import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Db } from "@/db/client";
import { customers, orderItems, orders, products, users } from "@/db/schema";
import type { OrderStatus } from "@/db/schema";
import { BusinessRuleError, NotFoundError } from "@/domain/errors";
import {
  assertCanEditDraft,
  assertCancelReason,
  assertNotSelfApproval,
  assertStockAvailable,
  assertTransition,
  assertWithinCreditLimit,
  orderTotalCents,
  validateItems,
} from "@/domain/orders";
import { assertCan, type Actor } from "@/domain/permissions";
import { historyOf, record } from "./audit";
import type { OrderInput } from "./schemas";

const creator = alias(users, "criador");
const approver = alias(users, "aprovador");

export const PAGE_SIZE = 15;

export async function listOrders(db: Db, actor: Actor, filters: { status?: OrderStatus; page?: number } = {}) {
  assertCan(actor, "pedidos:ler");
  const page = Math.max(1, filters.page ?? 1);
  const where = filters.status ? eq(orders.status, filters.status) : undefined;

  const rows = await db
    .select({
      id: orders.id,
      number: orders.number,
      status: orders.status,
      totalCents: orders.totalCents,
      createdAt: orders.createdAt,
      customerName: customers.name,
      createdByName: creator.name,
    })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .innerJoin(creator, eq(creator.id, orders.createdById))
    .where(where)
    .orderBy(desc(orders.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);

  const [{ total }] = await db.select({ total: sql<number>`count(*)::int` }).from(orders).where(where);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getOrder(db: Db, actor: Actor, id: string) {
  assertCan(actor, "pedidos:ler");
  const [order] = await db
    .select({
      order: orders,
      customer: customers,
      createdByName: creator.name,
      approvedByName: approver.name,
    })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .innerJoin(creator, eq(creator.id, orders.createdById))
    .leftJoin(approver, eq(approver.id, orders.approvedById))
    .where(eq(orders.id, id));
  if (!order) throw new NotFoundError("Pedido");

  const items = await db
    .select({
      id: orderItems.id,
      productId: orderItems.productId,
      quantity: orderItems.quantity,
      unitPriceCents: orderItems.unitPriceCents,
      sku: products.sku,
      productName: products.name,
      stock: products.stock,
    })
    .from(orderItems)
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(eq(orderItems.orderId, id))
    .orderBy(products.name);

  const history = await historyOf(db, "pedido", id);
  return { ...order, items, history };
}

/** Preços vêm do cadastro no momento da criação/edição; o cliente da API não define preço. */
async function priceItems(db: Db, items: OrderInput["items"]) {
  validateItems(items);
  const found = await db
    .select()
    .from(products)
    .where(inArray(products.id, items.map((item) => item.productId)));
  const byId = new Map(found.map((product) => [product.id, product]));
  return items.map((item) => {
    const product = byId.get(item.productId);
    if (!product) throw new NotFoundError("Produto");
    if (!product.active) throw new BusinessRuleError(`O produto ${product.name} está inativo.`, "produto_inativo");
    return { ...item, unitPriceCents: product.priceCents };
  });
}

async function assertActiveCustomer(db: Db, customerId: string) {
  const [customer] = await db.select().from(customers).where(eq(customers.id, customerId));
  if (!customer) throw new NotFoundError("Cliente");
  if (!customer.active) throw new BusinessRuleError("Cliente inativo não pode receber novos pedidos.", "cliente_inativo");
  return customer;
}

export async function createOrder(db: Db, actor: Actor, input: OrderInput) {
  assertCan(actor, "pedidos:criar");
  await assertActiveCustomer(db, input.customerId);
  const priced = await priceItems(db, input.items);

  return db.transaction(async (tx) => {
    const [order] = await tx
      .insert(orders)
      .values({
        customerId: input.customerId,
        notes: input.notes,
        totalCents: orderTotalCents(priced),
        createdById: actor.id,
      })
      .returning();
    await tx.insert(orderItems).values(priced.map((item) => ({ ...item, orderId: order.id })));
    await record(tx, actor, "pedido.criado", "pedido", order.id, { total: order.totalCents });
    return order;
  });
}

async function loadForUpdate(db: Pick<Db, "select">, id: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, id)).for("update");
  if (!order) throw new NotFoundError("Pedido");
  return order;
}

export async function updateDraft(db: Db, actor: Actor, id: string, input: OrderInput) {
  assertCan(actor, "pedidos:criar");
  await assertActiveCustomer(db, input.customerId);
  const priced = await priceItems(db, input.items);

  return db.transaction(async (tx) => {
    const order = await loadForUpdate(tx, id);
    if (order.status !== "rascunho") {
      throw new BusinessRuleError("Só é possível editar pedidos em rascunho.", "pedido_nao_editavel");
    }
    assertCanEditDraft(actor, order.createdById);
    await tx.delete(orderItems).where(eq(orderItems.orderId, id));
    await tx.insert(orderItems).values(priced.map((item) => ({ ...item, orderId: id })));
    const [updated] = await tx
      .update(orders)
      .set({ customerId: input.customerId, notes: input.notes, totalCents: orderTotalCents(priced) })
      .where(eq(orders.id, id))
      .returning();
    await record(tx, actor, "pedido.editado", "pedido", id, { total: updated.totalCents });
    return updated;
  });
}

export async function submitOrder(db: Db, actor: Actor, id: string) {
  assertCan(actor, "pedidos:criar");
  return db.transaction(async (tx) => {
    const order = await loadForUpdate(tx, id);
    assertCanEditDraft(actor, order.createdById);
    assertTransition(order.status, "aguardando_aprovacao");
    const [updated] = await tx
      .update(orders)
      .set({ status: "aguardando_aprovacao", submittedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    await record(tx, actor, "pedido.enviado", "pedido", id);
    return updated;
  });
}

/**
 * Aprovação: verifica autoaprovação, estoque e limite de crédito, e reserva o estoque.
 * Pedido e produtos ficam bloqueados (SELECT ... FOR UPDATE) para evitar aprovações concorrentes
 * que consumam o mesmo saldo.
 */
export async function approveOrder(db: Db, actor: Actor, id: string) {
  assertCan(actor, "pedidos:aprovar");
  return db.transaction(async (tx) => {
    const order = await loadForUpdate(tx, id);
    assertTransition(order.status, "aprovado");
    assertNotSelfApproval(actor, order.createdById);

    const items = await tx
      .select({
        productId: orderItems.productId,
        quantity: orderItems.quantity,
        productName: products.name,
        stock: products.stock,
      })
      .from(orderItems)
      .innerJoin(products, eq(products.id, orderItems.productId))
      .where(eq(orderItems.orderId, id))
      .for("update", { of: products });
    assertStockAvailable(items);

    const [customer] = await tx.select().from(customers).where(eq(customers.id, order.customerId));
    const [{ open }] = await tx
      .select({ open: sql<number>`coalesce(sum(${orders.totalCents}), 0)::int` })
      .from(orders)
      .where(and(eq(orders.customerId, order.customerId), eq(orders.status, "aprovado")));
    assertWithinCreditLimit({
      creditLimitCents: customer.creditLimitCents,
      openApprovedCents: open,
      orderTotalCents: order.totalCents,
    });

    for (const item of items) {
      await tx
        .update(products)
        .set({ stock: sql`${products.stock} - ${item.quantity}` })
        .where(eq(products.id, item.productId));
    }
    const [updated] = await tx
      .update(orders)
      .set({ status: "aprovado", approvedById: actor.id, approvedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    await record(tx, actor, "pedido.aprovado", "pedido", id);
    return updated;
  });
}

export async function invoiceOrder(db: Db, actor: Actor, id: string) {
  assertCan(actor, "pedidos:faturar");
  return db.transaction(async (tx) => {
    const order = await loadForUpdate(tx, id);
    assertTransition(order.status, "faturado");
    const [updated] = await tx
      .update(orders)
      .set({ status: "faturado", invoicedAt: new Date() })
      .where(eq(orders.id, id))
      .returning();
    await record(tx, actor, "pedido.faturado", "pedido", id);
    return updated;
  });
}

/** Cancelamento: operador só cancela os próprios pedidos ainda não aprovados; aprovado devolve o estoque. */
export async function cancelOrder(db: Db, actor: Actor, id: string, reason: string) {
  assertCan(actor, "pedidos:cancelar");
  const motivo = assertCancelReason(reason);
  return db.transaction(async (tx) => {
    const order = await loadForUpdate(tx, id);
    assertTransition(order.status, "cancelado");
    if (actor.role === "operador") {
      assertCanEditDraft(actor, order.createdById);
      if (order.status === "aprovado") {
        throw new BusinessRuleError("Pedidos aprovados só podem ser cancelados por um gestor.", "cancelamento_restrito");
      }
    }
    if (order.status === "aprovado") {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      for (const item of items) {
        await tx
          .update(products)
          .set({ stock: sql`${products.stock} + ${item.quantity}` })
          .where(eq(products.id, item.productId));
      }
    }
    const [updated] = await tx
      .update(orders)
      .set({ status: "cancelado", canceledAt: new Date(), cancelReason: motivo })
      .where(eq(orders.id, id))
      .returning();
    await record(tx, actor, "pedido.cancelado", "pedido", id, { motivo, statusAnterior: order.status });
    return updated;
  });
}

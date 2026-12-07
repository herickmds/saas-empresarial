import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { customers, orders, products } from "@/db/schema";
import { ConflictError, NotFoundError } from "@/domain/errors";
import { assertCan, type Actor } from "@/domain/permissions";
import { record } from "./audit";
import type { CustomerInput, ProductInput } from "./schemas";

function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: string; cause?: { code?: string } })?.code ?? (error as { cause?: { code?: string } })?.cause?.code;
  return code === "23505";
}

/* ----------------------------- Clientes ----------------------------- */

export async function listCustomers(db: Db, actor: Actor, search?: string) {
  assertCan(actor, "clientes:ler");
  const term = search?.trim();
  // Exposição: soma dos pedidos aprovados e ainda não faturados de cada cliente.
  const exposure = db
    .select({ customerId: orders.customerId, open: sql<number>`sum(${orders.totalCents})::int`.as("aberto") })
    .from(orders)
    .where(eq(orders.status, "aprovado"))
    .groupBy(orders.customerId)
    .as("exposicao");
  return db
    .select({
      id: customers.id,
      name: customers.name,
      document: customers.document,
      email: customers.email,
      city: customers.city,
      creditLimitCents: customers.creditLimitCents,
      active: customers.active,
      openCents: sql<number>`coalesce(${exposure.open}, 0)::int`,
    })
    .from(customers)
    .leftJoin(exposure, eq(exposure.customerId, customers.id))
    .where(term ? or(ilike(customers.name, `%${term}%`), ilike(customers.document, `%${term.replace(/\D/g, "") || term}%`)) : undefined)
    .orderBy(asc(customers.name));
}

export async function activeCustomers(db: Db, actor: Actor) {
  assertCan(actor, "pedidos:criar");
  return db
    .select({ id: customers.id, name: customers.name })
    .from(customers)
    .where(eq(customers.active, true))
    .orderBy(asc(customers.name));
}

export async function getCustomer(db: Db, actor: Actor, id: string) {
  assertCan(actor, "clientes:ler");
  const [customer] = await db.select().from(customers).where(eq(customers.id, id));
  if (!customer) throw new NotFoundError("Cliente");
  return customer;
}

export async function saveCustomer(db: Db, actor: Actor, input: CustomerInput, id?: string) {
  assertCan(actor, "clientes:gerenciar");
  const values = {
    name: input.name,
    document: input.document,
    email: input.email,
    city: input.city,
    creditLimitCents: input.creditLimit,
  };
  try {
    if (id) {
      const [updated] = await db.update(customers).set(values).where(eq(customers.id, id)).returning();
      if (!updated) throw new NotFoundError("Cliente");
      await record(db, actor, "cliente.editado", "cliente", id);
      return updated;
    }
    const [created] = await db.insert(customers).values(values).returning();
    await record(db, actor, "cliente.criado", "cliente", created.id);
    return created;
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError("Já existe um cliente com este CNPJ.");
    throw error;
  }
}

export async function setCustomerActive(db: Db, actor: Actor, id: string, active: boolean) {
  assertCan(actor, "clientes:gerenciar");
  const [updated] = await db.update(customers).set({ active }).where(eq(customers.id, id)).returning();
  if (!updated) throw new NotFoundError("Cliente");
  await record(db, actor, active ? "cliente.ativado" : "cliente.desativado", "cliente", id);
  return updated;
}

/* ----------------------------- Produtos ----------------------------- */

export const LOW_STOCK = 50;

export async function listProducts(db: Db, actor: Actor, search?: string) {
  assertCan(actor, "produtos:ler");
  const term = search?.trim();
  return db
    .select()
    .from(products)
    .where(term ? or(ilike(products.name, `%${term}%`), ilike(products.sku, `%${term}%`)) : undefined)
    .orderBy(asc(products.name));
}

export async function activeProducts(db: Db, actor: Actor) {
  assertCan(actor, "pedidos:criar");
  return db
    .select({ id: products.id, name: products.name, sku: products.sku, priceCents: products.priceCents, stock: products.stock })
    .from(products)
    .where(eq(products.active, true))
    .orderBy(asc(products.name));
}

export async function getProduct(db: Db, actor: Actor, id: string) {
  assertCan(actor, "produtos:ler");
  const [product] = await db.select().from(products).where(eq(products.id, id));
  if (!product) throw new NotFoundError("Produto");
  return product;
}

export async function saveProduct(db: Db, actor: Actor, input: ProductInput, id?: string) {
  assertCan(actor, "produtos:gerenciar");
  const values = { sku: input.sku, name: input.name, priceCents: input.price, stock: input.stock };
  try {
    if (id) {
      const [updated] = await db.update(products).set(values).where(eq(products.id, id)).returning();
      if (!updated) throw new NotFoundError("Produto");
      await record(db, actor, "produto.editado", "produto", id, { estoque: input.stock, preco: input.price });
      return updated;
    }
    const [created] = await db.insert(products).values(values).returning();
    await record(db, actor, "produto.criado", "produto", created.id);
    return created;
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictError("Já existe um produto com este SKU.");
    throw error;
  }
}

export async function setProductActive(db: Db, actor: Actor, id: string, active: boolean) {
  assertCan(actor, "produtos:gerenciar");
  const [updated] = await db.update(products).set({ active }).where(eq(products.id, id)).returning();
  if (!updated) throw new NotFoundError("Produto");
  await record(db, actor, active ? "produto.ativado" : "produto.desativado", "produto", id);
  return updated;
}

/** Itens com estoque abaixo do mínimo, usados no dashboard. */
export async function lowStockProducts(db: Db) {
  return db
    .select({ id: products.id, name: products.name, sku: products.sku, stock: products.stock })
    .from(products)
    .where(and(eq(products.active, true), sql`${products.stock} < ${LOW_STOCK}`))
    .orderBy(asc(products.stock));
}


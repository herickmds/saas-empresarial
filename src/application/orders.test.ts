import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createTestDb, type Db } from "@/db/client";
import { customers, products, users } from "@/db/schema";
import type { Actor } from "@/domain/permissions";
import { ForbiddenError } from "@/domain/errors";
import { approveOrder, cancelOrder, createOrder, getOrder, invoiceOrder, submitOrder, updateDraft } from "./orders";
import { getDashboard } from "./dashboard";
import { changeRole } from "./users";
import { listCustomers } from "./catalog";

let db: Db;
let operador: Actor;
let gestor: Actor;
let admin: Actor;
let customerId: string;
let caixaId: string;
let fitaId: string;

async function makeUser(name: string, role: Actor["role"], isDemo = false): Promise<Actor> {
  const [user] = await db
    .insert(users)
    .values({ name, email: `${role}-${name}@teste.local`, role, passwordHash: "x", isDemo })
    .returning();
  return { id: user.id, name: user.name, role: user.role };
}

beforeEach(async () => {
  db = await createTestDb();
  operador = await makeUser("Op", "operador");
  gestor = await makeUser("Ge", "gestor");
  admin = await makeUser("Ad", "admin");
  const [customer] = await db
    .insert(customers)
    .values({ name: "Cliente Teste", document: "11222333000181", email: "c@teste.local", city: "Vitória", creditLimitCents: 10_000 })
    .returning();
  customerId = customer.id;
  const [caixa, fita] = await db
    .insert(products)
    .values([
      { sku: "CX-1", name: "Caixa", priceCents: 1_000, stock: 10 },
      { sku: "FT-1", name: "Fita", priceCents: 500, stock: 2 },
    ])
    .returning();
  caixaId = caixa.id;
  fitaId = fita.id;
});

describe("fluxo do pedido", () => {
  it("cria, envia, aprova (reservando estoque) e fatura", async () => {
    const order = await createOrder(db, operador, {
      customerId,
      notes: null,
      items: [
        { productId: caixaId, quantity: 3 },
        { productId: fitaId, quantity: 2 },
      ],
    });
    expect(order.status).toBe("rascunho");
    expect(order.totalCents).toBe(4_000);

    await submitOrder(db, operador, order.id);
    await approveOrder(db, gestor, order.id);
    const [caixa] = await db.select().from(products).where(eq(products.id, caixaId));
    expect(caixa.stock).toBe(7);

    const invoiced = await invoiceOrder(db, gestor, order.id);
    expect(invoiced.status).toBe("faturado");

    const detail = await getOrder(db, operador, order.id);
    expect(detail.history.map((h) => h.action)).toEqual(
      expect.arrayContaining(["pedido.criado", "pedido.enviado", "pedido.aprovado", "pedido.faturado"]),
    );
  });

  it("lista a exposição de crédito só com pedidos aprovados não faturados", async () => {
    const order = await createOrder(db, operador, { customerId, notes: null, items: [{ productId: caixaId, quantity: 2 }] });
    await submitOrder(db, operador, order.id);
    expect((await listCustomers(db, gestor))[0].openCents).toBe(0);
    await approveOrder(db, gestor, order.id);
    expect((await listCustomers(db, gestor))[0].openCents).toBe(2_000);
    await invoiceOrder(db, gestor, order.id);
    expect((await listCustomers(db, gestor))[0].openCents).toBe(0);
  });

  it("usa o preço do cadastro, não o enviado pelo cliente", async () => {
    const order = await createOrder(db, operador, {
      customerId,
      notes: null,
      // Campo extra é ignorado: o tipo não aceita preço e o serviço busca o preço no banco.
      items: [{ productId: caixaId, quantity: 1, unitPriceCents: 1 } as never],
    });
    expect(order.totalCents).toBe(1_000);
  });

  it("bloqueia aprovação pelo operador e autoaprovação do gestor", async () => {
    const order = await createOrder(db, gestor, { customerId, notes: null, items: [{ productId: caixaId, quantity: 1 }] });
    await submitOrder(db, gestor, order.id);
    await expect(approveOrder(db, operador, order.id)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(approveOrder(db, gestor, order.id)).rejects.toThrow(/não pode aprová-lo/);
    await expect(approveOrder(db, admin, order.id)).resolves.toMatchObject({ status: "aprovado" });
  });

  it("recusa aprovação acima do limite de crédito e sem estoque", async () => {
    const big = await createOrder(db, operador, { customerId, notes: null, items: [{ productId: caixaId, quantity: 10 }] });
    await submitOrder(db, operador, big.id);
    await approveOrder(db, gestor, big.id); // 10.000 = limite exato

    const over = await createOrder(db, operador, { customerId, notes: null, items: [{ productId: fitaId, quantity: 1 }] });
    await submitOrder(db, operador, over.id);
    await expect(approveOrder(db, gestor, over.id)).rejects.toThrow(/Limite de crédito/);

    await db.update(customers).set({ creditLimitCents: 1_000_000 });
    const noStock = await createOrder(db, operador, { customerId, notes: null, items: [{ productId: caixaId, quantity: 1 }] });
    await submitOrder(db, operador, noStock.id);
    await expect(approveOrder(db, gestor, noStock.id)).rejects.toThrow(/Estoque insuficiente/);
  });

  it("cancelar pedido aprovado devolve o estoque; operador não pode", async () => {
    const order = await createOrder(db, operador, { customerId, notes: null, items: [{ productId: fitaId, quantity: 2 }] });
    await submitOrder(db, operador, order.id);
    await approveOrder(db, gestor, order.id);
    await expect(cancelOrder(db, operador, order.id, "Cliente desistiu")).rejects.toThrow(/gestor/);
    await cancelOrder(db, gestor, order.id, "Cliente desistiu");
    const [fita] = await db.select().from(products).where(eq(products.id, fitaId));
    expect(fita.stock).toBe(2);
  });

  it("operador não edita rascunho de outra pessoa", async () => {
    const order = await createOrder(db, gestor, { customerId, notes: null, items: [{ productId: caixaId, quantity: 1 }] });
    const outroOperador = await makeUser("Op2", "operador");
    await expect(
      updateDraft(db, outroOperador, order.id, { customerId, notes: null, items: [{ productId: caixaId, quantity: 2 }] }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("cliente inativo não recebe pedidos", async () => {
    await db.update(customers).set({ active: false });
    await expect(
      createOrder(db, operador, { customerId, notes: null, items: [{ productId: caixaId, quantity: 1 }] }),
    ).rejects.toThrow(/inativo/);
  });
});

describe("usuários e dashboard", () => {
  it("protege contas de demonstração e a própria conta", async () => {
    const demo = await makeUser("Demo", "operador", true);
    await expect(changeRole(db, admin, demo.id, "admin")).rejects.toThrow(/demonstração/);
    await expect(changeRole(db, admin, admin.id, "operador")).rejects.toThrow(/próprio/);
    await expect(changeRole(db, gestor, operador.id, "admin")).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("agrega faturamento por status e mês", async () => {
    const order = await createOrder(db, operador, { customerId, notes: null, items: [{ productId: caixaId, quantity: 2 }] });
    await submitOrder(db, operador, order.id);
    await approveOrder(db, gestor, order.id);
    await invoiceOrder(db, gestor, order.id);
    const dashboard = await getDashboard(db, gestor);
    expect(dashboard.byStatus.faturado).toMatchObject({ count: 1, total: 2_000 });
    expect(dashboard.months).toHaveLength(6);
    expect(dashboard.months.at(-1)?.total).toBe(2_000);
    expect(dashboard.lowStock.map((p) => p.sku)).toContain("FT-1");
  });
});

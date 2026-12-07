import bcrypt from "bcryptjs";
import { sql } from "drizzle-orm";
import type { Db } from "./client";
import { auditLog, customers, orderItems, orders, products, users } from "./schema";
import type { OrderStatus } from "./schema";

/** Senha das contas de demonstração, exibida na tela de login. Não é um segredo. */
export const DEMO_PASSWORD = "demo1234";

export const demoAccounts = [
  { name: "Ana Admin", email: "admin@demo.gestorb2b.app", role: "admin" as const },
  { name: "Gabriel Gestor", email: "gestor@demo.gestorb2b.app", role: "gestor" as const },
  { name: "Olívia Operadora", email: "operador@demo.gestorb2b.app", role: "operador" as const },
];

const customerSeed = [
  { name: "Papelaria Horizonte Ltda.", city: "Vitória - ES", limit: 2_500_000 },
  { name: "Mercado Bom Preço Ltda.", city: "Vila Velha - ES", limit: 4_000_000 },
  { name: "Clínica Vida Plena S.A.", city: "Serra - ES", limit: 1_500_000 },
  { name: "Escola Saber Mais Ltda.", city: "Cachoeiro de Itapemirim - ES", limit: 1_200_000 },
  { name: "Construtora Alicerce Ltda.", city: "Linhares - ES", limit: 6_000_000 },
  { name: "Farmácia Bem-Estar Ltda.", city: "Guarapari - ES", limit: 900_000 },
  { name: "Restaurante Sabor da Terra ME", city: "Colatina - ES", limit: 600_000 },
  { name: "Oficina Motor Forte Ltda.", city: "Aracruz - ES", limit: 800_000 },
];

const productSeed = [
  { sku: "PAP-A4-500", name: "Papel A4 75g (resma 500 fls)", price: 2890, stock: 420 },
  { sku: "CX-PAP-40", name: "Caixa de papelão 40x30x25", price: 690, stock: 900 },
  { sku: "FIT-ADES-48", name: "Fita adesiva transparente 48mm", price: 549, stock: 1200 },
  { sku: "TON-HP-85A", name: "Toner compatível 85A", price: 8990, stock: 60 },
  { sku: "CAN-AZ-50", name: "Caneta esferográfica azul (cx 50)", price: 3490, stock: 150 },
  { sku: "LUV-NIT-100", name: "Luva nitrílica (cx 100)", price: 4290, stock: 210 },
  { sku: "ALC-70-1L", name: "Álcool 70% 1 litro", price: 1190, stock: 330 },
  { sku: "PAP-TOA-1000", name: "Papel toalha interfolha (1000 fls)", price: 2290, stock: 280 },
  { sku: "SAC-LIX-100", name: "Saco de lixo 100L (pct 100)", price: 3990, stock: 140 },
  { sku: "COP-DESC-180", name: "Copo descartável 180ml (pct 100)", price: 790, stock: 600 },
  { sku: "ETI-A4-100", name: "Etiqueta adesiva A4 (100 fls)", price: 5490, stock: 35 },
  { sku: "PAS-AZ-AZ", name: "Pasta AZ lombo largo", price: 1890, stock: 12 },
];

/** Gerador determinístico, para os dados de demonstração serem sempre os mesmos. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

/** Gera um CNPJ fictício com dígitos verificadores válidos. */
function fakeCnpj(index: number): string {
  const base = `${String(10 + index * 7).padStart(2, "0")}${String(345678 + index * 1111).padStart(6, "0")}0001`;
  const dv = (digits: string) => {
    let weight = digits.length - 7;
    let sum = 0;
    for (const char of digits) {
      sum += Number(char) * weight;
      weight = weight === 2 ? 9 : weight - 1;
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  const first = dv(base);
  const second = dv(base + first);
  return `${base}${first}${second}`;
}

export async function seedIfEmpty(db: Db): Promise<boolean> {
  const [{ count }] = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  if (count > 0) return false;
  await seed(db);
  return true;
}

/** Apaga tudo e recria os dados de demonstração (usado pelo reset diário). */
export async function resetDemoData(db: Db): Promise<void> {
  await db.execute(sql`truncate table auditoria, itens_pedido, pedidos, produtos, clientes, usuarios restart identity cascade`);
  await seed(db);
}

async function seed(db: Db): Promise<void> {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const createdUsers = await db
    .insert(users)
    .values(demoAccounts.map((account) => ({ ...account, passwordHash, isDemo: true })))
    .returning();
  const byRole = Object.fromEntries(createdUsers.map((user) => [user.role, user]));

  const createdCustomers = await db
    .insert(customers)
    .values(
      customerSeed.map((customer, index) => ({
        name: customer.name,
        document: fakeCnpj(index),
        email: `compras@${customer.name.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}.exemplo.com.br`,
        city: customer.city,
        creditLimitCents: customer.limit,
        active: index !== 7,
      })),
    )
    .returning();

  const createdProducts = await db
    .insert(products)
    .values(productSeed.map((product) => ({ sku: product.sku, name: product.name, priceCents: product.price, stock: product.stock })))
    .returning();

  const rand = random(42);
  const now = Date.now();
  const day = 86_400_000;
  const statuses: OrderStatus[] = [
    ...Array<OrderStatus>(14).fill("faturado"),
    ...Array<OrderStatus>(4).fill("aprovado"),
    ...Array<OrderStatus>(4).fill("aguardando_aprovacao"),
    ...Array<OrderStatus>(3).fill("rascunho"),
    ...Array<OrderStatus>(3).fill("cancelado"),
  ];

  for (const [index, status] of statuses.entries()) {
    const customer = createdCustomers[Math.floor(rand() * 7)];
    const age = status === "faturado" ? 10 + Math.floor(rand() * 170) : Math.floor(rand() * 12);
    const createdAt = new Date(now - age * day - Math.floor(rand() * day));
    const itemCount = 1 + Math.floor(rand() * 3);
    const picked = [...createdProducts].sort(() => rand() - 0.5).slice(0, itemCount);
    const items = picked.map((product) => ({
      productId: product.id,
      quantity: 1 + Math.floor(rand() * 12),
      unitPriceCents: product.priceCents,
    }));
    const total = items.reduce((sum, item) => sum + item.quantity * item.unitPriceCents, 0);
    const creator = index % 3 === 0 ? byRole.gestor : byRole.operador;
    const approver = creator.id === byRole.gestor.id ? byRole.admin : byRole.gestor;
    const approved = status === "aprovado" || status === "faturado";

    const [order] = await db
      .insert(orders)
      .values({
        customerId: customer.id,
        status,
        totalCents: total,
        createdById: creator.id,
        createdAt,
        submittedAt: status === "rascunho" ? null : new Date(createdAt.getTime() + 2 * 3_600_000),
        approvedById: approved ? approver.id : null,
        approvedAt: approved ? new Date(createdAt.getTime() + 6 * 3_600_000) : null,
        invoicedAt: status === "faturado" ? new Date(createdAt.getTime() + day) : null,
        canceledAt: status === "cancelado" ? new Date(createdAt.getTime() + 3 * 3_600_000) : null,
        cancelReason: status === "cancelado" ? "Cliente solicitou o cancelamento." : null,
      })
      .returning();

    await db.insert(orderItems).values(items.map((item) => ({ ...item, orderId: order.id })));
    await db.insert(auditLog).values({
      actorId: creator.id,
      action: "pedido.criado",
      entity: "pedido",
      entityId: order.id,
      data: { origem: "dados de demonstração" },
      createdAt,
    });
  }
}

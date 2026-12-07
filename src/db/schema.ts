import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const roleEnum = pgEnum("perfil", ["admin", "gestor", "operador"]);

export const orderStatusEnum = pgEnum("status_pedido", [
  "rascunho",
  "aguardando_aprovacao",
  "aprovado",
  "faturado",
  "cancelado",
]);

export const users = pgTable(
  "usuarios",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("nome").notNull(),
    email: text("email").notNull(),
    passwordHash: text("senha_hash").notNull(),
    role: roleEnum("perfil").notNull(),
    active: boolean("ativo").notNull().default(true),
    /** Contas de demonstração não podem ser desativadas nem ter o perfil alterado. */
    isDemo: boolean("demo").notNull().default(false),
    createdAt: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("usuarios_email_idx").on(table.email)],
);

export const customers = pgTable(
  "clientes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("nome").notNull(),
    document: text("cnpj").notNull(),
    email: text("email").notNull(),
    city: text("cidade").notNull(),
    /** Limite de crédito em centavos. */
    creditLimitCents: integer("limite_credito_centavos").notNull(),
    active: boolean("ativo").notNull().default(true),
    createdAt: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("clientes_cnpj_idx").on(table.document)],
);

export const products = pgTable(
  "produtos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    sku: text("sku").notNull(),
    name: text("nome").notNull(),
    priceCents: integer("preco_centavos").notNull(),
    stock: integer("estoque").notNull(),
    active: boolean("ativo").notNull().default(true),
    createdAt: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("produtos_sku_idx").on(table.sku)],
);

export const orders = pgTable(
  "pedidos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    number: serial("numero").notNull(),
    customerId: uuid("cliente_id")
      .notNull()
      .references(() => customers.id),
    status: orderStatusEnum("status").notNull().default("rascunho"),
    totalCents: integer("total_centavos").notNull().default(0),
    notes: text("observacoes"),
    createdById: uuid("criado_por")
      .notNull()
      .references(() => users.id),
    approvedById: uuid("aprovado_por").references(() => users.id),
    createdAt: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
    submittedAt: timestamp("enviado_em", { withTimezone: true }),
    approvedAt: timestamp("aprovado_em", { withTimezone: true }),
    invoicedAt: timestamp("faturado_em", { withTimezone: true }),
    canceledAt: timestamp("cancelado_em", { withTimezone: true }),
    cancelReason: text("motivo_cancelamento"),
  },
  (table) => [
    index("pedidos_status_idx").on(table.status),
    index("pedidos_cliente_idx").on(table.customerId),
  ],
);

export const orderItems = pgTable(
  "itens_pedido",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("pedido_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("produto_id")
      .notNull()
      .references(() => products.id),
    quantity: integer("quantidade").notNull(),
    unitPriceCents: integer("preco_unitario_centavos").notNull(),
  },
  (table) => [index("itens_pedido_pedido_idx").on(table.orderId)],
);

export const auditLog = pgTable(
  "auditoria",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("usuario_id").references(() => users.id),
    action: text("acao").notNull(),
    entity: text("entidade").notNull(),
    entityId: text("entidade_id").notNull(),
    data: jsonb("dados"),
    createdAt: timestamp("criado_em", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("auditoria_entidade_idx").on(table.entity, table.entityId)],
);

export type Role = (typeof roleEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type User = typeof users.$inferSelect;
export type Customer = typeof customers.$inferSelect;
export type Product = typeof products.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;

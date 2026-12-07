import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { customers, orders } from "@/db/schema";
import type { OrderStatus } from "@/db/schema";
import { assertCan, type Actor } from "@/domain/permissions";
import { lowStockProducts } from "./catalog";

const MONTHS = 6;

export async function getDashboard(db: Db, actor: Actor) {
  assertCan(actor, "dashboard:ler");

  const byStatusRows = await db
    .select({ status: orders.status, count: sql<number>`count(*)::int`, total: sql<number>`coalesce(sum(${orders.totalCents}),0)::int` })
    .from(orders)
    .groupBy(orders.status);
  const byStatus = Object.fromEntries(byStatusRows.map((row) => [row.status, row])) as Partial<
    Record<OrderStatus, { count: number; total: number }>
  >;

  const since = new Date();
  since.setUTCDate(1);
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCMonth(since.getUTCMonth() - (MONTHS - 1));

  const monthly = await db
    .select({
      month: sql<string>`to_char(date_trunc('month', ${orders.invoicedAt}), 'YYYY-MM')`,
      total: sql<number>`sum(${orders.totalCents})::int`,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(and(eq(orders.status, "faturado"), gte(orders.invoicedAt, since)))
    .groupBy(sql`1`)
    .orderBy(sql`1`);

  // Preenche os meses sem faturamento para o gráfico ter sempre 6 colunas.
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const d = new Date(since);
    d.setUTCMonth(since.getUTCMonth() + i);
    const key = d.toISOString().slice(0, 7);
    const row = monthly.find((m) => m.month === key);
    return { key, total: row?.total ?? 0, count: row?.count ?? 0 };
  });

  const topCustomers = await db
    .select({ id: customers.id, name: customers.name, total: sql<number>`sum(${orders.totalCents})::int` })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .where(eq(orders.status, "faturado"))
    .groupBy(customers.id, customers.name)
    .orderBy(desc(sql`sum(${orders.totalCents})`))
    .limit(5);

  const pending = await db
    .select({ id: orders.id, number: orders.number, totalCents: orders.totalCents, customerName: customers.name, submittedAt: orders.submittedAt })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .where(eq(orders.status, "aguardando_aprovacao"))
    .orderBy(orders.submittedAt)
    .limit(5);

  const invoicedCount = byStatus.faturado?.count ?? 0;
  const invoicedTotal = byStatus.faturado?.total ?? 0;

  return {
    byStatus,
    months,
    topCustomers,
    pending,
    lowStock: await lowStockProducts(db),
    averageTicketCents: invoicedCount ? Math.round(invoicedTotal / invoicedCount) : 0,
  };
}

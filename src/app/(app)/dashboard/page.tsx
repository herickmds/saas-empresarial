import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/db/client";
import { getDashboard } from "@/application/dashboard";
import { LOW_STOCK } from "@/application/catalog";
import { requireActor } from "@/lib/auth";
import { can } from "@/domain/permissions";
import { statusLabels } from "@/domain/orders";
import type { OrderStatus } from "@/db/schema";
import { date, money, monthLabel, orderNumber } from "@/lib/format";
import { Alert, Card, PageHeader } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

const statusOrder: OrderStatus[] = ["rascunho", "aguardando_aprovacao", "aprovado", "faturado", "cancelado"];

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const actor = await requireActor("dashboard:ler");
  const { erro } = await searchParams;
  const data = await getDashboard(await getDb(), actor);
  const maxMonth = Math.max(1, ...data.months.map((m) => m.total));
  const invoicedPeriod = data.months.reduce((sum, m) => sum + m.total, 0);

  return (
    <>
      <PageHeader title="Dashboard" description={`Olá, ${actor.name.split(" ")[0]}. Visão geral dos pedidos e do estoque.`} />
      {erro === "sem_permissao" && (
        <div className="mb-6">
          <Alert>Seu perfil não tem acesso à página solicitada.</Alert>
        </div>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {statusOrder.map((status) => (
          <li key={status}>
            <Link
              href={`/pedidos?status=${status}`}
              className="block rounded-lg bg-white p-4 ring-1 ring-line transition-colors hover:ring-brand"
            >
              <span className="text-[13px] text-muted">{statusLabels[status]}</span>
              <span className="mt-1 block text-2xl font-semibold tabular-nums text-ink">{data.byStatus[status]?.count ?? 0}</span>
              <span className="block text-[13px] tabular-nums text-muted">{money(data.byStatus[status]?.total ?? 0)}</span>
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card title="Faturamento dos últimos 6 meses" className="md:col-span-2">
          <div className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
            <p>
              <span className="text-muted">No período </span>
              <span className="font-semibold tabular-nums">{money(invoicedPeriod)}</span>
            </p>
            <p>
              <span className="text-muted">Ticket médio </span>
              <span className="font-semibold tabular-nums">{money(data.averageTicketCents)}</span>
            </p>
          </div>
          <div className="mt-5 flex h-48 items-end gap-3" role="img" aria-label="Gráfico de barras do faturamento mensal">
            {data.months.map((month) => (
              <div key={month.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="text-[12px] tabular-nums text-muted">{month.total ? money(month.total).replace(/,\d{2}$/, "") : "—"}</span>
                <div
                  className="w-full max-w-14 rounded-t bg-brand"
                  style={{ height: `${Math.max(2, (month.total / maxMonth) * 100)}%` }}
                  title={`${monthLabel(month.key)}: ${money(month.total)} em ${month.count} pedido(s)`}
                />
                <span className="text-[13px] text-muted">{monthLabel(month.key)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Maiores clientes (faturado)">
          {data.topCustomers.length === 0 ? (
            <p className="text-sm text-muted">Nenhum pedido faturado ainda.</p>
          ) : (
            <ol className="grid grid-cols-1 gap-3">
              {data.topCustomers.map((customer, index) => (
                <li key={customer.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="mr-2 text-muted tabular-nums">{index + 1}.</span>
                    {customer.name}
                  </span>
                  <span className="shrink-0 font-medium tabular-nums">{money(customer.total)}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card
          title="Aguardando aprovação"
          className="md:order-last md:col-span-2 xl:order-none"
          actions={
            <Link href="/pedidos?status=aguardando_aprovacao" className="text-sm text-brand hover:underline">
              Ver todos
            </Link>
          }
        >
          {data.pending.length === 0 ? (
            <p className="text-sm text-muted">Nenhum pedido aguardando aprovação.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.pending.map((order) => (
                <li key={order.id}>
                  <Link href={`/pedidos/${order.id}`} className="flex items-center justify-between gap-4 py-2.5 text-sm hover:text-brand">
                    <span className="min-w-0 truncate">
                      <span className="font-medium tabular-nums">{orderNumber(order.number)}</span>
                      <span className="text-muted"> · {order.customerName}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-medium tabular-nums">{money(order.totalCents)}</span>
                      <span className="block text-[12px] text-muted">enviado em {date(order.submittedAt)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!can(actor, "pedidos:aprovar") && data.pending.length > 0 && (
            <p className="mt-3 text-[13px] text-muted">Seu perfil acompanha estes pedidos; a aprovação é feita por gestores.</p>
          )}
        </Card>

        <Card title={`Estoque abaixo de ${LOW_STOCK} unidades`}>
          {data.lowStock.length === 0 ? (
            <p className="text-sm text-muted">Nenhum produto com estoque baixo.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-2.5">
              {data.lowStock.map((product) => (
                <li key={product.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">{product.name}</span>
                  <span className="shrink-0 font-medium tabular-nums text-amber-800">{product.stock} un.</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

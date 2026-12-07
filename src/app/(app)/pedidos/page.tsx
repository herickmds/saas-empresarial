import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getDb } from "@/db/client";
import { listOrders } from "@/application/orders";
import { requireActor } from "@/lib/auth";
import { can } from "@/domain/permissions";
import { statusLabels } from "@/domain/orders";
import type { OrderStatus } from "@/db/schema";
import { dateTime, money, orderNumber } from "@/lib/format";
import { ButtonLink, EmptyState, PageHeader, StatusBadge, Table, Td, Th, cn } from "@/components/ui";

export const metadata: Metadata = { title: "Pedidos" };

const statuses = Object.keys(statusLabels) as OrderStatus[];

function href(status?: OrderStatus, page?: number) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page && page > 1) params.set("pagina", String(page));
  const query = params.toString();
  return query ? `/pedidos?${query}` : "/pedidos";
}

export default async function OrdersPage({ searchParams }: PageProps<"/pedidos">) {
  const actor = await requireActor("pedidos:ler");
  const params = await searchParams;
  const status = statuses.find((s) => s === params.status);
  const page = Number(params.pagina) || 1;
  const result = await listOrders(await getDb(), actor, { status, page });

  return (
    <>
      <PageHeader
        title="Pedidos"
        description={`${result.total} pedido(s)${status ? ` com status ${statusLabels[status].toLowerCase()}` : ""}.`}
        actions={
          can(actor, "pedidos:criar") && (
            <ButtonLink href="/pedidos/novo">
              <Plus className="h-4 w-4" aria-hidden="true" /> Novo pedido
            </ButtonLink>
          )
        }
      />

      <nav aria-label="Filtrar por status" className="mb-4 flex gap-1.5 overflow-x-auto pb-1">
        {[undefined, ...statuses].map((s) => (
          <Link
            key={s ?? "todos"}
            href={href(s)}
            aria-current={s === status ? "page" : undefined}
            className={cn(
              "shrink-0 rounded-full px-3 py-1.5 text-sm ring-1 ring-inset transition-colors",
              s === status ? "bg-ink text-white ring-ink" : "bg-white text-muted ring-line hover:text-ink",
            )}
          >
            {s ? statusLabels[s] : "Todos"}
          </Link>
        ))}
      </nav>

      {result.rows.length === 0 ? (
        <EmptyState>Nenhum pedido encontrado.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Número</Th>
              <Th>Cliente</Th>
              <Th>Status</Th>
              <Th className="text-right">Total</Th>
              <Th>Criado por</Th>
              <Th>Criado em</Th>
            </tr>
          </thead>
          <tbody>
            {result.rows.map((order) => (
              <tr key={order.id} className="hover:bg-paper/60">
                <Td>
                  <Link href={`/pedidos/${order.id}`} className="font-medium tabular-nums text-brand hover:underline">
                    {orderNumber(order.number)}
                  </Link>
                </Td>
                <Td>{order.customerName}</Td>
                <Td>
                  <StatusBadge status={order.status} />
                </Td>
                <Td className="text-right font-medium tabular-nums">{money(order.totalCents)}</Td>
                <Td className="text-muted">{order.createdByName}</Td>
                <Td className="whitespace-nowrap text-muted">{dateTime(order.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {result.pages > 1 && (
        <nav aria-label="Paginação" className="mt-4 flex items-center justify-between text-sm">
          <span className="text-muted">
            Página {result.page} de {result.pages}
          </span>
          <span className="flex gap-2">
            {result.page > 1 && (
              <ButtonLink variant="secondary" href={href(status, result.page - 1)}>
                Anterior
              </ButtonLink>
            )}
            {result.page < result.pages && (
              <ButtonLink variant="secondary" href={href(status, result.page + 1)}>
                Próxima
              </ButtonLink>
            )}
          </span>
        </nav>
      )}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { getOrder } from "@/application/orders";
import { actionLabels } from "@/application/audit";
import { requireActor } from "@/lib/auth";
import { NotFoundError } from "@/domain/errors";
import { can, type Actor } from "@/domain/permissions";
import { canTransition } from "@/domain/orders";
import type { Order } from "@/db/schema";
import { formatCnpj } from "@/domain/cnpj";
import { dateTime, money, orderNumber } from "@/lib/format";
import { Card, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui";
import { OrderActions, type AllowedActions } from "./order-actions";

export const metadata: Metadata = { title: "Pedido" };

/** Espelha as regras do backend apenas para decidir quais botões mostrar; a validação real acontece nos casos de uso. */
function allowedActions(actor: Actor, order: Order): AllowedActions {
  const own = order.createdById === actor.id;
  const canEditDraft = order.status === "rascunho" && can(actor, "pedidos:criar") && (actor.role !== "operador" || own);
  const approveCandidate = order.status === "aguardando_aprovacao" && can(actor, "pedidos:aprovar");
  return {
    edit: canEditDraft,
    submit: canEditDraft,
    approve: approveCandidate && !own,
    approveBlockedReason: approveCandidate && own ? "Você criou este pedido; outro gestor precisa aprová-lo." : undefined,
    invoice: order.status === "aprovado" && can(actor, "pedidos:faturar"),
    cancel:
      canTransition(order.status, "cancelado") &&
      can(actor, "pedidos:cancelar") &&
      (actor.role !== "operador" || (own && order.status !== "aprovado")),
  };
}

function describe(data: unknown): string | null {
  const total = (data as { total?: unknown } | null)?.total;
  return typeof total === "number" ? `Total ${money(total)}` : null;
}

export default async function OrderPage({ params }: PageProps<"/pedidos/[id]">) {
  const actor = await requireActor("pedidos:ler");
  const { id } = await params;
  const detail = await getOrder(await getDb(), actor, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const { order, customer, items, history } = detail;

  return (
    <>
      <Link href="/pedidos" className="text-sm text-muted hover:text-ink">
        ← Pedidos
      </Link>
      <div className="mt-3">
        <PageHeader
          title={`Pedido ${orderNumber(order.number)}`}
          description={`Criado por ${detail.createdByName} em ${dateTime(order.createdAt)}`}
          actions={<StatusBadge status={order.status} />}
        />
      </div>

      <div className="mb-6">
        <OrderActions id={order.id} allowed={allowedActions(actor, order)} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="grid min-w-0 content-start gap-6 xl:col-span-2">
          <Table>
            <thead>
              <tr>
                <Th>Produto</Th>
                <Th className="text-right">Qtd.</Th>
                <Th className="text-right">Preço unit.</Th>
                <Th className="text-right">Subtotal</Th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <Td>
                    <span className="block font-medium">{item.productName}</span>
                    <span className="block text-[13px] text-muted">{item.sku}</span>
                  </Td>
                  <Td className="text-right tabular-nums">{item.quantity}</Td>
                  <Td className="text-right tabular-nums">{money(item.unitPriceCents)}</Td>
                  <Td className="text-right font-medium tabular-nums">{money(item.unitPriceCents * item.quantity)}</Td>
                </tr>
              ))}
              <tr>
                <Td className="font-semibold">Total</Td>
                <Td />
                <Td />
                <Td className="text-right text-base font-semibold tabular-nums">{money(order.totalCents)}</Td>
              </tr>
            </tbody>
          </Table>

          {order.notes && (
            <Card title="Observações">
              <p className="text-sm whitespace-pre-line">{order.notes}</p>
            </Card>
          )}
          {order.cancelReason && (
            <Card title="Motivo do cancelamento">
              <p className="text-sm">{order.cancelReason}</p>
            </Card>
          )}
        </div>

        <div className="grid min-w-0 content-start gap-6 sm:grid-cols-2 xl:grid-cols-1">
          <Card title="Cliente">
            <dl className="grid gap-2 text-sm">
              <div>
                <dt className="text-muted">Razão social</dt>
                <dd className="font-medium">
                  <Link href={`/clientes/${customer.id}`} className="hover:text-brand">
                    {customer.name}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-muted">CNPJ</dt>
                <dd className="tabular-nums">{formatCnpj(customer.document)}</dd>
              </div>
              <div>
                <dt className="text-muted">Limite de crédito</dt>
                <dd className="tabular-nums">{money(customer.creditLimitCents)}</dd>
              </div>
              {detail.approvedByName && (
                <div>
                  <dt className="text-muted">Aprovado por</dt>
                  <dd>
                    {detail.approvedByName} em {dateTime(order.approvedAt)}
                  </dd>
                </div>
              )}
            </dl>
          </Card>

          <Card title="Histórico">
            <ol className="grid gap-4">
              {history.map((entry) => (
                <li key={entry.id} className="border-l-2 border-line pl-3 text-sm">
                  <p className="font-medium">{actionLabels[entry.action] ?? entry.action}</p>
                  <p className="text-[13px] text-muted">
                    {entry.actorName ?? "Sistema"} · {dateTime(entry.createdAt)}
                  </p>
                  {describe(entry.data) && <p className="mt-0.5 text-[13px] text-muted">{describe(entry.data)}</p>}
                </li>
              ))}
            </ol>
          </Card>
        </div>
      </div>
    </>
  );
}

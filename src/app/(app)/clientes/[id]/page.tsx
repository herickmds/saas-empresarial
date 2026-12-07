import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { getCustomer } from "@/application/catalog";
import { toggleCustomerAction } from "@/app/actions";
import { requireActor } from "@/lib/auth";
import { can } from "@/domain/permissions";
import { NotFoundError } from "@/domain/errors";
import { formatCnpj } from "@/domain/cnpj";
import { money, moneyInput } from "@/lib/format";
import { Button, Card, PageHeader, Pill } from "@/components/ui";
import { CustomerForm } from "../customer-form";

export const metadata: Metadata = { title: "Cliente" };

export default async function CustomerPage({ params }: PageProps<"/clientes/[id]">) {
  const actor = await requireActor("clientes:ler");
  const { id } = await params;
  const customer = await getCustomer(await getDb(), actor, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const manage = can(actor, "clientes:gerenciar");

  return (
    <>
      <Link href="/clientes" className="text-sm text-muted hover:text-ink">
        ← Clientes
      </Link>
      <div className="mt-3">
        <PageHeader
          title={customer.name}
          description={formatCnpj(customer.document)}
          actions={customer.active ? <Pill>Ativo</Pill> : <Pill tone="off">Inativo</Pill>}
        />
      </div>

      {manage ? (
        <div className="grid gap-6">
          <CustomerForm
            id={customer.id}
            initial={{
              name: customer.name,
              document: formatCnpj(customer.document),
              email: customer.email,
              city: customer.city,
              creditLimit: moneyInput(customer.creditLimitCents),
            }}
          />
          <form action={toggleCustomerAction} className="flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-5 ring-1 ring-line">
            <input type="hidden" name="id" value={customer.id} />
            <input type="hidden" name="ativo" value={customer.active ? "0" : "1"} />
            <p className="text-sm text-muted">
              {customer.active ? "Clientes inativos não recebem novos pedidos." : "Reative para permitir novos pedidos."}
            </p>
            <Button type="submit" variant={customer.active ? "danger" : "secondary"}>
              {customer.active ? "Desativar cliente" : "Reativar cliente"}
            </Button>
          </form>
        </div>
      ) : (
        <Card className="max-w-2xl">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">E-mail</dt>
              <dd>{customer.email}</dd>
            </div>
            <div>
              <dt className="text-muted">Cidade</dt>
              <dd>{customer.city}</dd>
            </div>
            <div>
              <dt className="text-muted">Limite de crédito</dt>
              <dd className="tabular-nums">{money(customer.creditLimitCents)}</dd>
            </div>
          </dl>
        </Card>
      )}
    </>
  );
}

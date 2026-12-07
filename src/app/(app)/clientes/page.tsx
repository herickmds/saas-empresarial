import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getDb } from "@/db/client";
import { listCustomers } from "@/application/catalog";
import { requireActor } from "@/lib/auth";
import { can } from "@/domain/permissions";
import { formatCnpj } from "@/domain/cnpj";
import { money } from "@/lib/format";
import { Alert, ButtonLink, EmptyState, PageHeader, Pill, Table, Td, Th } from "@/components/ui";
import { SearchForm } from "@/components/search-form";

export const metadata: Metadata = { title: "Clientes" };

export default async function CustomersPage({ searchParams }: PageProps<"/clientes">) {
  const actor = await requireActor("clientes:ler");
  const { q, salvo } = await searchParams;
  const search = typeof q === "string" ? q : undefined;
  const rows = await listCustomers(await getDb(), actor, search);
  const manage = can(actor, "clientes:gerenciar");

  return (
    <>
      <PageHeader
        title="Clientes"
        description="Exposição = pedidos aprovados ainda não faturados. Novos pedidos só são aprovados dentro do limite."
        actions={
          manage && (
            <ButtonLink href="/clientes/novo">
              <Plus className="h-4 w-4" aria-hidden="true" /> Novo cliente
            </ButtonLink>
          )
        }
      />
      {salvo && (
        <div className="mb-4">
          <Alert tone="success">Cliente salvo.</Alert>
        </div>
      )}
      <SearchForm action="/clientes" defaultValue={search} placeholder="Buscar por razão social ou CNPJ" />

      {rows.length === 0 ? (
        <EmptyState>Nenhum cliente encontrado.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>Razão social</Th>
              <Th>CNPJ</Th>
              <Th>Cidade</Th>
              <Th className="text-right">Exposição / limite</Th>
              <Th>Situação</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((customer) => {
              const usage = customer.creditLimitCents ? customer.openCents / customer.creditLimitCents : 0;
              return (
                <tr key={customer.id} className="hover:bg-paper/60">
                  <Td>
                    <Link href={`/clientes/${customer.id}`} className="font-medium text-brand hover:underline">
                      {customer.name}
                    </Link>
                    <span className="block text-[13px] text-muted">{customer.email}</span>
                  </Td>
                  <Td className="whitespace-nowrap tabular-nums">{formatCnpj(customer.document)}</Td>
                  <Td className="whitespace-nowrap">{customer.city}</Td>
                  <Td className="whitespace-nowrap text-right tabular-nums">
                    <span className={usage > 0.8 ? "font-medium text-amber-800" : undefined}>{money(customer.openCents)}</span>
                    <span className="text-muted"> / {money(customer.creditLimitCents)}</span>
                  </Td>
                  <Td>{customer.active ? <Pill>Ativo</Pill> : <Pill tone="off">Inativo</Pill>}</Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </>
  );
}

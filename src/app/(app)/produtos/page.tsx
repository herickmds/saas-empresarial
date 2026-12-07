import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getDb } from "@/db/client";
import { LOW_STOCK, listProducts } from "@/application/catalog";
import { requireActor } from "@/lib/auth";
import { can } from "@/domain/permissions";
import { money } from "@/lib/format";
import { Alert, ButtonLink, EmptyState, PageHeader, Pill, Table, Td, Th } from "@/components/ui";
import { SearchForm } from "@/components/search-form";

export const metadata: Metadata = { title: "Produtos" };

export default async function ProductsPage({ searchParams }: PageProps<"/produtos">) {
  const actor = await requireActor("produtos:ler");
  const { q, salvo } = await searchParams;
  const search = typeof q === "string" ? q : undefined;
  const rows = await listProducts(await getDb(), actor, search);

  return (
    <>
      <PageHeader
        title="Produtos"
        description="O estoque é reservado na aprovação do pedido e devolvido se um pedido aprovado for cancelado."
        actions={
          can(actor, "produtos:gerenciar") && (
            <ButtonLink href="/produtos/novo">
              <Plus className="h-4 w-4" aria-hidden="true" /> Novo produto
            </ButtonLink>
          )
        }
      />
      {salvo && (
        <div className="mb-4">
          <Alert tone="success">Produto salvo.</Alert>
        </div>
      )}
      <SearchForm action="/produtos" defaultValue={search} placeholder="Buscar por nome ou SKU" />

      {rows.length === 0 ? (
        <EmptyState>Nenhum produto encontrado.</EmptyState>
      ) : (
        <Table>
          <thead>
            <tr>
              <Th>SKU</Th>
              <Th>Produto</Th>
              <Th className="text-right">Preço</Th>
              <Th className="text-right">Estoque</Th>
              <Th>Situação</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((product) => (
              <tr key={product.id} className="hover:bg-paper/60">
                <Td className="whitespace-nowrap font-mono text-[13px]">{product.sku}</Td>
                <Td>
                  <Link href={`/produtos/${product.id}`} className="font-medium text-brand hover:underline">
                    {product.name}
                  </Link>
                </Td>
                <Td className="text-right tabular-nums">{money(product.priceCents)}</Td>
                <Td className="text-right tabular-nums">
                  {product.stock < LOW_STOCK ? <Pill tone="warn">{product.stock}</Pill> : product.stock}
                </Td>
                <Td>{product.active ? <Pill>Ativo</Pill> : <Pill tone="off">Inativo</Pill>}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </>
  );
}

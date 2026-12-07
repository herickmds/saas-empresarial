import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/db/client";
import { getProduct } from "@/application/catalog";
import { toggleProductAction } from "@/app/actions";
import { requireActor } from "@/lib/auth";
import { can } from "@/domain/permissions";
import { NotFoundError } from "@/domain/errors";
import { money, moneyInput } from "@/lib/format";
import { Button, Card, PageHeader, Pill } from "@/components/ui";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Produto" };

export default async function ProductPage({ params }: PageProps<"/produtos/[id]">) {
  const actor = await requireActor("produtos:ler");
  const { id } = await params;
  const product = await getProduct(await getDb(), actor, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  const manage = can(actor, "produtos:gerenciar");

  return (
    <>
      <Link href="/produtos" className="text-sm text-muted hover:text-ink">
        ← Produtos
      </Link>
      <div className="mt-3">
        <PageHeader
          title={product.name}
          description={product.sku}
          actions={product.active ? <Pill>Ativo</Pill> : <Pill tone="off">Inativo</Pill>}
        />
      </div>

      {manage ? (
        <div className="grid gap-6">
          <ProductForm
            id={product.id}
            initial={{ sku: product.sku, name: product.name, price: moneyInput(product.priceCents), stock: String(product.stock) }}
          />
          <form action={toggleProductAction} className="flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-lg bg-white p-5 ring-1 ring-line">
            <input type="hidden" name="id" value={product.id} />
            <input type="hidden" name="ativo" value={product.active ? "0" : "1"} />
            <p className="text-sm text-muted">
              {product.active ? "Produtos inativos não podem entrar em novos pedidos." : "Reative para voltar a vender este produto."}
            </p>
            <Button type="submit" variant={product.active ? "danger" : "secondary"}>
              {product.active ? "Desativar produto" : "Reativar produto"}
            </Button>
          </form>
        </div>
      ) : (
        <Card className="max-w-2xl">
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Preço</dt>
              <dd className="tabular-nums">{money(product.priceCents)}</dd>
            </div>
            <div>
              <dt className="text-muted">Estoque</dt>
              <dd className="tabular-nums">{product.stock} unidades</dd>
            </div>
          </dl>
        </Card>
      )}
    </>
  );
}

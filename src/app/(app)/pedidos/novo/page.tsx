import type { Metadata } from "next";
import { getDb } from "@/db/client";
import { activeCustomers, activeProducts } from "@/application/catalog";
import { requireActor } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { OrderForm } from "../order-form";

export const metadata: Metadata = { title: "Novo pedido" };

export default async function NewOrderPage() {
  const actor = await requireActor("pedidos:criar");
  const db = await getDb();
  const [customers, products] = await Promise.all([activeCustomers(db, actor), activeProducts(db, actor)]);

  return (
    <>
      <PageHeader title="Novo pedido" description="Os preços vêm do cadastro de produtos. Estoque e limite de crédito são conferidos na aprovação." />
      <OrderForm customers={customers} products={products} />
    </>
  );
}

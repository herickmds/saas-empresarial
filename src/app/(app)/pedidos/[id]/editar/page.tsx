import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { activeCustomers, activeProducts } from "@/application/catalog";
import { getOrder } from "@/application/orders";
import { requireActor } from "@/lib/auth";
import { NotFoundError } from "@/domain/errors";
import { orderNumber } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { OrderForm } from "../../order-form";

export const metadata: Metadata = { title: "Editar pedido" };

export default async function EditOrderPage({ params }: PageProps<"/pedidos/[id]/editar">) {
  const actor = await requireActor("pedidos:criar");
  const { id } = await params;
  const db = await getDb();
  const detail = await getOrder(db, actor, id).catch((error) => {
    if (error instanceof NotFoundError) notFound();
    throw error;
  });
  if (detail.order.status !== "rascunho") redirect(`/pedidos/${id}`);
  if (actor.role === "operador" && detail.order.createdById !== actor.id) redirect(`/pedidos/${id}`);

  const [customers, products] = await Promise.all([activeCustomers(db, actor), activeProducts(db, actor)]);

  return (
    <>
      <PageHeader title={`Editar pedido ${orderNumber(detail.order.number)}`} description="Somente rascunhos podem ser editados." />
      <OrderForm
        id={id}
        customers={customers}
        products={products}
        initial={{
          customerId: detail.order.customerId,
          notes: detail.order.notes ?? "",
          items: detail.items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
        }}
      />
    </>
  );
}

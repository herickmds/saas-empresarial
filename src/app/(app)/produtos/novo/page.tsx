import type { Metadata } from "next";
import { requireActor } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Novo produto" };

export default async function NewProductPage() {
  await requireActor("produtos:gerenciar");
  return (
    <>
      <PageHeader title="Novo produto" description="O SKU é único e fica em maiúsculas." />
      <ProductForm />
    </>
  );
}

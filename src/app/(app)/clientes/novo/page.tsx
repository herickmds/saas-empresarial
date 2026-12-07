import type { Metadata } from "next";
import { requireActor } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { CustomerForm } from "../customer-form";

export const metadata: Metadata = { title: "Novo cliente" };

export default async function NewCustomerPage() {
  await requireActor("clientes:gerenciar");
  return (
    <>
      <PageHeader title="Novo cliente" description="O CNPJ é validado pelos dígitos verificadores e não pode se repetir." />
      <CustomerForm />
    </>
  );
}

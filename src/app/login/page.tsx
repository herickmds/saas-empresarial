import type { Metadata } from "next";
import Link from "next/link";
import { DEMO_PASSWORD, demoAccounts } from "@/db/seed";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

const descriptions = {
  admin: "Acesso total, incluindo gestão de usuários.",
  gestor: "Aprova, fatura e cancela pedidos; mantém clientes e produtos.",
  operador: "Cria e envia pedidos; não aprova.",
};

export default function LoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Link href="/" className="text-sm text-muted hover:text-ink">
          ← Sobre o projeto
        </Link>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Entrar no Gestor B2B</h1>
        <p className="mt-1 text-[15px] text-muted">Ambiente de demonstração. Os dados são restaurados todos os dias.</p>
        <div className="mt-6 rounded-lg bg-white p-6 ring-1 ring-line">
          <LoginForm
            demoPassword={DEMO_PASSWORD}
            demoAccounts={demoAccounts.map((account) => ({
              email: account.email,
              label: account.name,
              description: descriptions[account.role],
            }))}
          />
        </div>
      </div>
    </main>
  );
}

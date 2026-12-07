import Link from "next/link";
import { ArrowRight, Code2 } from "lucide-react";
import { buttonClass } from "@/components/ui";

const highlights = [
  { title: "Perfis de acesso", text: "Administrador, gestor e operador, com permissões verificadas no backend em cada caso de uso." },
  { title: "Regras de negócio", text: "Pedido passa por rascunho, aprovação e faturamento. A aprovação confere estoque, limite de crédito e bloqueia autoaprovação." },
  { title: "Dashboard", text: "Faturamento dos últimos seis meses, pedidos por status, aprovações pendentes e estoque baixo." },
  { title: "API REST", text: "Os mesmos casos de uso expostos em /api/v1 com token Bearer, validação de entrada e erros padronizados." },
  { title: "Auditoria", text: "Cada ação relevante fica registrada com autor, data e dados, e aparece no histórico do pedido." },
  { title: "Testes", text: "Regras de domínio e o fluxo completo de pedidos testados contra um PostgreSQL real em memória." },
];

const repoUrl = "https://github.com/herickmds/saas-empresarial";

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-14 sm:py-20">
      <p className="text-sm font-medium text-brand">Projeto autoral de Herick Marçal</p>
      <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl">
        Gestor B2B: clientes, produtos e pedidos com aprovação e controle de acesso
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-muted">
        Aplicação Full Stack de demonstração para distribuidoras: Next.js e React no frontend, Node.js e TypeScript no backend,
        PostgreSQL com migrações versionadas. As regras de negócio ficam isoladas da camada HTTP.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/login" className={buttonClass("primary")}>
          Entrar na demonstração <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
        <Link href="/docs" className={buttonClass("secondary")}>
          Documentação da API
        </Link>
        <a href={repoUrl} className={buttonClass("ghost")} target="_blank" rel="noopener noreferrer">
          <Code2 className="h-4 w-4" aria-hidden="true" /> Código-fonte
        </a>
      </div>

      <ul className="mt-14 grid gap-px overflow-hidden rounded-lg bg-line ring-1 ring-line sm:grid-cols-2 lg:grid-cols-3">
        {highlights.map((item) => (
          <li key={item.title} className="bg-white p-5">
            <h2 className="font-semibold text-ink">{item.title}</h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted">{item.text}</p>
          </li>
        ))}
      </ul>

      <p className="mt-10 text-sm text-muted">
        Empresas, CNPJs e pedidos são fictícios. Portfólio:{" "}
        <a href="https://herick-marcal.vercel.app" className="text-brand underline-offset-2 hover:underline">
          herick-marcal.vercel.app
        </a>
      </p>
    </main>
  );
}

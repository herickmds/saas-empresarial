import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "API REST",
  description: "Documentação da API REST do Gestor B2B: autenticação, pedidos, clientes, produtos e dashboard.",
};

const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

interface Endpoint {
  method: "GET" | "POST" | "PUT";
  path: string;
  description: string;
  permission: string;
}

const groups: { title: string; endpoints: Endpoint[] }[] = [
  {
    title: "Pedidos",
    endpoints: [
      { method: "GET", path: "/api/v1/pedidos?status=&pagina=", description: "Lista paginada (15 por página), filtrável por status.", permission: "todos" },
      { method: "POST", path: "/api/v1/pedidos", description: "Cria um rascunho. Corpo: customerId, notes?, items[{productId, quantity}].", permission: "todos" },
      { method: "GET", path: "/api/v1/pedidos/{id}", description: "Pedido com cliente, itens e histórico de auditoria.", permission: "todos" },
      { method: "PUT", path: "/api/v1/pedidos/{id}", description: "Edita um rascunho (mesmo corpo da criação).", permission: "autor ou gestor" },
      { method: "POST", path: "/api/v1/pedidos/{id}/enviar", description: "Envia o rascunho para aprovação.", permission: "autor ou gestor" },
      { method: "POST", path: "/api/v1/pedidos/{id}/aprovar", description: "Confere crédito e estoque e reserva o estoque. Quem criou não aprova.", permission: "gestor, admin" },
      { method: "POST", path: "/api/v1/pedidos/{id}/faturar", description: "Fatura um pedido aprovado.", permission: "gestor, admin" },
      { method: "POST", path: "/api/v1/pedidos/{id}/cancelar", description: "Cancela com motivo ({\"motivo\": \"...\"}). Aprovado devolve o estoque.", permission: "todos, com restrições" },
    ],
  },
  {
    title: "Clientes e produtos",
    endpoints: [
      { method: "GET", path: "/api/v1/clientes?busca=", description: "Clientes com exposição de crédito (aprovados não faturados).", permission: "todos" },
      { method: "POST", path: "/api/v1/clientes", description: "Cria cliente. Corpo: name, document (CNPJ), email, city, creditLimit (reais).", permission: "gestor, admin" },
      { method: "GET", path: "/api/v1/clientes/{id}", description: "Detalhe do cliente.", permission: "todos" },
      { method: "PUT", path: "/api/v1/clientes/{id}", description: "Atualiza cliente.", permission: "gestor, admin" },
      { method: "GET", path: "/api/v1/produtos?busca=", description: "Produtos com preço em centavos e estoque.", permission: "todos" },
      { method: "POST", path: "/api/v1/produtos", description: "Cria produto. Corpo: sku, name, price (reais), stock.", permission: "gestor, admin" },
      { method: "GET", path: "/api/v1/produtos/{id}", description: "Detalhe do produto.", permission: "todos" },
      { method: "PUT", path: "/api/v1/produtos/{id}", description: "Atualiza produto.", permission: "gestor, admin" },
    ],
  },
  {
    title: "Indicadores",
    endpoints: [{ method: "GET", path: "/api/v1/dashboard", description: "Totais por status, faturamento de 6 meses, maiores clientes e estoque baixo.", permission: "todos" }],
  },
];

const errors = [
  ["400", "entrada_invalida", "Validação falhou; campos traz a mensagem de cada campo."],
  ["401", "nao_autenticado", "Token ausente, inválido ou expirado."],
  ["403", "sem_permissao", "O perfil não tem a permissão exigida."],
  ["404", "nao_encontrado", "Recurso inexistente."],
  ["409", "conflito", "Duplicidade, como CNPJ ou SKU já cadastrado."],
  ["422", "regra de negócio", "Ex.: limite_de_credito, estoque_insuficiente, autoaprovacao, transicao_invalida."],
];

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-lg bg-ink p-4 text-[13px] leading-relaxed text-white">
      <code>{children}</code>
    </pre>
  );
}

const methodStyles = { GET: "text-emerald-700", POST: "text-brand", PUT: "text-amber-700" };

export default function DocsPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-5 py-12">
      <Link href="/" className="text-sm text-muted hover:text-ink">
        ← Gestor B2B
      </Link>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">API REST</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">
        A API usa os mesmos casos de uso da interface: permissões, regras de negócio e auditoria são aplicadas no backend, não na tela.
        Respostas de sucesso vêm em <code>{"{ dados }"}</code>; erros, em <code>{"{ erro: { codigo, mensagem, campos? } }"}</code>.
      </p>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Autenticação</h2>
        <p className="mt-2 text-[15px] text-muted">
          Troque e-mail e senha por um token JWT (HS256, 8 horas) e envie no cabeçalho <code>Authorization</code>. As contas de demonstração estão na{" "}
          <Link href="/login" className="text-brand hover:underline">
            página de login
          </Link>
          .
        </p>
        <div className="mt-4 grid gap-3">
          <Code>{`curl -X POST ${base}/api/v1/auth/token \\
  -H "Content-Type: application/json" \\
  -d '{"email":"gestor@demo.gestorb2b.app","password":"demo1234"}'`}</Code>
          <Code>{`curl ${base}/api/v1/pedidos?status=aguardando_aprovacao \\
  -H "Authorization: Bearer $TOKEN"`}</Code>
        </div>
      </section>

      {groups.map((group) => (
        <section key={group.title} className="mt-10">
          <h2 className="text-xl font-semibold">{group.title}</h2>
          <ul className="mt-4 divide-y divide-line overflow-hidden rounded-lg bg-white ring-1 ring-line">
            {group.endpoints.map((endpoint) => (
              <li key={endpoint.method + endpoint.path} className="grid gap-1 px-4 py-3 sm:grid-cols-[4rem_1fr]">
                <span className={`font-mono text-[13px] font-semibold ${methodStyles[endpoint.method]}`}>{endpoint.method}</span>
                <div className="min-w-0">
                  <code className="break-all text-[13px] text-ink">{endpoint.path}</code>
                  <p className="mt-0.5 text-sm text-muted">{endpoint.description}</p>
                  <p className="text-[13px] text-muted">Perfis: {endpoint.permission}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Exemplo: criar e enviar um pedido</h2>
        <div className="mt-4 grid gap-3">
          <Code>{`curl -X POST ${base}/api/v1/pedidos \\
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \\
  -d '{"customerId":"<uuid>","items":[{"productId":"<uuid>","quantity":10}]}'

curl -X POST ${base}/api/v1/pedidos/<id>/enviar -H "Authorization: Bearer $TOKEN"`}</Code>
          <Code>{`HTTP/1.1 422
{ "erro": { "codigo": "limite_de_credito",
            "mensagem": "Limite de crédito insuficiente: disponível R$ 3.200,00, pedido R$ 5.480,00." } }`}</Code>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl font-semibold">Códigos de erro</h2>
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-lg bg-white ring-1 ring-line">
          {errors.map(([status, code, text]) => (
            <li key={status} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[4rem_12rem_1fr]">
              <span className="font-mono font-semibold">{status}</span>
              <code className="text-[13px]">{code}</code>
              <span className="text-muted">{text}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

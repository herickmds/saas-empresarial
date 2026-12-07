# Gestor B2B · SaaS Empresarial

Projeto autoral de [Herick Marçal](https://herick-marcal.vercel.app): uma aplicação Full Stack para distribuidoras que vendem para outras empresas. Cadastro de clientes e produtos, pedidos com fluxo de aprovação, perfis de acesso, dashboard, API REST e trilha de auditoria.

Empresas, CNPJs e pedidos são fictícios. O ambiente de demonstração é restaurado todos os dias.

## O que o projeto mostra

- **Regras de negócio isoladas da camada HTTP.** `src/domain` tem funções puras (máquina de estados do pedido, limite de crédito, estoque, CNPJ, permissões). `src/application` tem os casos de uso, usados igualmente pelas telas (server actions) e pela API REST.
- **Permissões no backend.** Cada caso de uso confere o perfil (`assertCan`). A interface só esconde o que o perfil não pode fazer.
- **Fluxo do pedido:** rascunho → aguardando aprovação → aprovado → faturado, com cancelamento a partir dos três primeiros.
  - Quem criou o pedido não pode aprová-lo.
  - A aprovação confere o limite de crédito do cliente (pedidos aprovados ainda não faturados + o pedido atual) e o estoque, reservando-o com `SELECT ... FOR UPDATE` dentro de uma transação.
  - Cancelar um pedido aprovado devolve o estoque. Operadores só cancelam os próprios pedidos ainda não aprovados.
  - O preço de cada item vem do cadastro no momento do pedido; o cliente da API não define preço.
- **Auditoria:** cada ação relevante grava autor, data e dados, e aparece no histórico do pedido.
- **API REST** em `/api/v1` com token Bearer (JWT HS256), validação com zod e erros padronizados (`400`, `401`, `403`, `404`, `409`, `422`). Documentação em `/docs`.
- **Testes** das regras de domínio e do fluxo completo de pedidos contra um PostgreSQL real em memória (PGlite).

## Perfis

| Perfil | Pode |
| --- | --- |
| Operador | Criar, editar e enviar os próprios pedidos; consultar clientes, produtos e dashboard |
| Gestor | Tudo do operador, mais aprovar, faturar e cancelar pedidos e manter clientes e produtos |
| Administrador | Tudo do gestor, mais gerenciar usuários |

Contas de demonstração (senha `demo1234`): `admin@demo.gestorb2b.app`, `gestor@demo.gestorb2b.app`, `operador@demo.gestorb2b.app`.

## Tecnologias

Next.js 16 (App Router, server actions), React 19, TypeScript, Tailwind CSS 4, PostgreSQL com Drizzle ORM e migrações versionadas, zod, jose, bcrypt e Vitest. Em produção: Vercel e Neon.

## Rodando localmente

Requer Node.js 20.9 ou mais recente.

```bash
npm install
npm run dev
```

Sem `DATABASE_URL`, a aplicação usa um PostgreSQL embutido (PGlite) gravado em `.data/`, aplica as migrações e popula os dados de demonstração na primeira requisição. Abra http://localhost:3000.

```bash
npm test          # testes de domínio e integração
npm run typecheck
npm run lint
```

## Variáveis de ambiente

Veja `.env.example`.

| Variável | Uso |
| --- | --- |
| `DATABASE_URL` | Conexão PostgreSQL (ou `POSTGRES_URL`, criada pela integração Neon da Vercel). Sem ela, usa o PGlite local. |
| `AUTH_SECRET` | Chave de assinatura dos tokens de sessão (obrigatória em produção, 32+ caracteres). |
| `CRON_SECRET` | Protege `/api/cron/reset`, que restaura os dados de demonstração diariamente. |
| `NEXT_PUBLIC_APP_URL` | URL pública, usada nos exemplos da documentação da API. |

## Deploy

O build (`npm run build`) aplica as migrações e popula os dados de demonstração quando o banco está vazio, e então gera a aplicação. Na Vercel, o cron definido em `vercel.json` restaura a demonstração todos os dias às 06:00 UTC.

## Estrutura

```
src/
  domain/        regras puras: pedidos, permissões, CNPJ, erros
  application/   casos de uso com acesso ao banco, permissões e auditoria
  db/            schema Drizzle, conexão, migração e dados de demonstração
  lib/           sessão, autenticação, API e formatação
  app/           páginas, server actions e rotas da API
drizzle/         migrações SQL versionadas
```

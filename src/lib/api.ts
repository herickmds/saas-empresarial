import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getDb, type Db } from "@/db/client";
import { findActiveUser } from "@/application/users";
import { fieldErrors } from "@/application/schemas";
import { BusinessRuleError, ConflictError, DomainError, ForbiddenError, NotFoundError } from "@/domain/errors";
import type { Actor } from "@/domain/permissions";
import { SESSION_COOKIE, verifyToken } from "./session";

export class UnauthorizedError extends Error {}

/** Autenticação da API: `Authorization: Bearer <token>` ou o cookie de sessão do navegador. */
async function authenticate(request: NextRequest, db: Db): Promise<Actor> {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7) : request.cookies.get(SESSION_COOKIE)?.value;
  const claims = await verifyToken(token);
  if (!claims) throw new UnauthorizedError();
  const user = await findActiveUser(db, claims.sub);
  if (!user) throw new UnauthorizedError();
  return { id: user.id, name: user.name, role: user.role };
}

function problem(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ erro: { codigo: code, mensagem: message, ...extra } }, { status });
}

/** Traduz erros de domínio e validação em respostas JSON padronizadas. */
export function toResponse(error: unknown) {
  if (error instanceof UnauthorizedError) return problem(401, "nao_autenticado", "Token ausente, inválido ou expirado.");
  if (error instanceof z.ZodError) return problem(400, "entrada_invalida", "Dados inválidos.", { campos: fieldErrors(error) });
  if (error instanceof ForbiddenError) return problem(403, error.code, error.message);
  if (error instanceof NotFoundError) return problem(404, error.code, error.message);
  if (error instanceof ConflictError) return problem(409, error.code, error.message);
  if (error instanceof BusinessRuleError || error instanceof DomainError) return problem(422, error.code, error.message);
  if (error instanceof SyntaxError) return problem(400, "json_invalido", "Corpo da requisição não é um JSON válido.");
  console.error(error);
  return problem(500, "erro_interno", "Erro inesperado. Tente novamente.");
}

type Handler<P> = (ctx: { request: NextRequest; db: Db; actor: Actor; params: P }) => Promise<unknown>;

/** Envolve um handler autenticado: resolve banco, usuário e parâmetros, e padroniza erros. */
export function route<P = Record<string, never>>(handler: Handler<P>, status = 200) {
  return async (request: NextRequest, context: { params: Promise<P> }) => {
    try {
      const db = await getDb();
      const actor = await authenticate(request, db);
      const params = context?.params ? await context.params : ({} as P);
      const result = await handler({ request, db, actor, params });
      return NextResponse.json({ dados: result }, { status });
    } catch (error) {
      return toResponse(error);
    }
  };
}

export function pageParam(request: NextRequest): number {
  const value = Number(request.nextUrl.searchParams.get("pagina") ?? "1");
  return Number.isInteger(value) && value > 0 ? value : 1;
}

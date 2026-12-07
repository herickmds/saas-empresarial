import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db/client";
import { findActiveUser } from "@/application/users";
import { can, type Actor, type Permission } from "@/domain/permissions";
import { SESSION_COOKIE, SESSION_HOURS, signToken, verifyToken } from "./session";

/**
 * Usuário da sessão atual, conferido no banco a cada requisição:
 * um usuário desativado ou com perfil alterado perde o acesso antigo na hora.
 */
export const getActor = cache(async (): Promise<Actor | null> => {
  const store = await cookies();
  const claims = await verifyToken(store.get(SESSION_COOKIE)?.value);
  if (!claims) return null;
  const user = await findActiveUser(await getDb(), claims.sub);
  return user ? { id: user.id, name: user.name, role: user.role } : null;
});

/** Para páginas: exige sessão e, opcionalmente, uma permissão. */
export async function requireActor(permission?: Permission): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/login");
  if (permission && !can(actor, permission)) redirect("/dashboard?erro=sem_permissao");
  return actor;
}

export async function startSession(user: { id: string; name: string; role: Actor["role"] }) {
  const token = await signToken({ sub: user.id, name: user.name, role: user.role });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
}

export async function endSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

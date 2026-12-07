import { jwtVerify, SignJWT } from "jose";
import type { Role } from "@/domain/permissions";

export const SESSION_COOKIE = "sessao";
export const SESSION_HOURS = 8;

export interface SessionClaims {
  sub: string;
  name: string;
  role: Role;
}

function secretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) {
    throw new Error("AUTH_SECRET ausente ou curto demais (mínimo de 32 caracteres).");
  }
  // Em desenvolvimento, uma chave local fixa evita configuração extra. Nunca usada em produção.
  return new TextEncoder().encode(secret ?? "chave-local-de-desenvolvimento-nao-usar-em-producao");
}

export async function signToken(claims: SessionClaims, hours = SESSION_HOURS): Promise<string> {
  return new SignJWT({ name: claims.name, role: claims.role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime(`${hours}h`)
    .sign(secretKey());
}

export async function verifyToken(token: string | undefined): Promise<SessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    if (!payload.sub || typeof payload.name !== "string" || typeof payload.role !== "string") return null;
    return { sub: payload.sub, name: payload.name, role: payload.role as Role };
  } catch {
    return null;
  }
}

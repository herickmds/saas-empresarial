import bcrypt from "bcryptjs";
import { asc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { users } from "@/db/schema";
import { BusinessRuleError, ConflictError, NotFoundError } from "@/domain/errors";
import { assertCan, type Actor, type Role } from "@/domain/permissions";
import { record } from "./audit";
import type { UserInput } from "./schemas";

export async function authenticate(db: Db, email: string, password: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
  // Compara mesmo quando o usuário não existe, para o tempo de resposta não revelar e-mails cadastrados.
  const ok = await bcrypt.compare(password, user?.passwordHash ?? "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva");
  if (!user || !ok || !user.active) return null;
  return user;
}

export async function findActiveUser(db: Db, id: string) {
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, active: users.active })
    .from(users)
    .where(eq(users.id, id));
  return user?.active ? user : null;
}

export async function listUsers(db: Db, actor: Actor) {
  assertCan(actor, "usuarios:gerenciar");
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, active: users.active, isDemo: users.isDemo, createdAt: users.createdAt })
    .from(users)
    .orderBy(asc(users.name));
}

export async function createUser(db: Db, actor: Actor, input: UserInput) {
  assertCan(actor, "usuarios:gerenciar");
  const passwordHash = await bcrypt.hash(input.password, 10);
  try {
    const [created] = await db
      .insert(users)
      .values({ name: input.name, email: input.email, role: input.role, passwordHash })
      .returning({ id: users.id, name: users.name, email: users.email, role: users.role });
    await record(db, actor, "usuario.criado", "usuario", created.id, { perfil: input.role });
    return created;
  } catch (error) {
    const code = (error as { code?: string; cause?: { code?: string } }).code ?? (error as { cause?: { code?: string } }).cause?.code;
    if (code === "23505") throw new ConflictError("Já existe um usuário com este e-mail.");
    throw error;
  }
}

async function loadManaged(db: Db, actor: Actor, id: string) {
  assertCan(actor, "usuarios:gerenciar");
  const [user] = await db.select().from(users).where(eq(users.id, id));
  if (!user) throw new NotFoundError("Usuário");
  if (user.id === actor.id) throw new BusinessRuleError("Você não pode alterar o próprio perfil ou acesso.", "autoalteracao");
  if (user.isDemo) throw new BusinessRuleError("Contas de demonstração não podem ser alteradas.", "conta_demo");
  return user;
}

export async function changeRole(db: Db, actor: Actor, id: string, role: Role) {
  await loadManaged(db, actor, id);
  await db.update(users).set({ role }).where(eq(users.id, id));
  await record(db, actor, "usuario.perfil_alterado", "usuario", id, { perfil: role });
}

export async function setUserActive(db: Db, actor: Actor, id: string, active: boolean) {
  await loadManaged(db, actor, id);
  await db.update(users).set({ active }).where(eq(users.id, id));
  await record(db, actor, active ? "usuario.ativado" : "usuario.desativado", "usuario", id);
}

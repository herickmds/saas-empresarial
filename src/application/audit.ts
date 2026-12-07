import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { auditLog, users } from "@/db/schema";
import type { Actor } from "@/domain/permissions";

type Executor = Pick<Db, "insert">;

export async function record(
  db: Executor,
  actor: Actor,
  action: string,
  entity: string,
  entityId: string,
  data?: Record<string, unknown>,
): Promise<void> {
  await db.insert(auditLog).values({ actorId: actor.id, action, entity, entityId, data: data ?? null });
}

export async function historyOf(db: Db, entity: string, entityId: string) {
  return db
    .select({
      id: auditLog.id,
      action: auditLog.action,
      data: auditLog.data,
      createdAt: auditLog.createdAt,
      actorName: users.name,
    })
    .from(auditLog)
    .leftJoin(users, eq(users.id, auditLog.actorId))
    .where(and(eq(auditLog.entity, entity), eq(auditLog.entityId, entityId)))
    .orderBy(desc(auditLog.createdAt));
}

export const actionLabels: Record<string, string> = {
  "pedido.criado": "Pedido criado",
  "pedido.editado": "Rascunho editado",
  "pedido.enviado": "Enviado para aprovação",
  "pedido.aprovado": "Pedido aprovado",
  "pedido.faturado": "Pedido faturado",
  "pedido.cancelado": "Pedido cancelado",
};

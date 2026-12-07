import { ForbiddenError } from "./errors";

export type Role = "admin" | "gestor" | "operador";

export type Permission =
  | "pedidos:ler"
  | "pedidos:criar"
  | "pedidos:aprovar"
  | "pedidos:faturar"
  | "pedidos:cancelar"
  | "clientes:ler"
  | "clientes:gerenciar"
  | "produtos:ler"
  | "produtos:gerenciar"
  | "usuarios:gerenciar"
  | "dashboard:ler"
  | "auditoria:ler";

const operador: Permission[] = [
  "pedidos:ler",
  "pedidos:criar",
  "pedidos:cancelar",
  "clientes:ler",
  "produtos:ler",
  "dashboard:ler",
];

const gestor: Permission[] = [
  ...operador,
  "pedidos:aprovar",
  "pedidos:faturar",
  "clientes:gerenciar",
  "produtos:gerenciar",
  "auditoria:ler",
];

const admin: Permission[] = [...gestor, "usuarios:gerenciar"];

export const permissionsByRole: Record<Role, ReadonlySet<Permission>> = {
  operador: new Set(operador),
  gestor: new Set(gestor),
  admin: new Set(admin),
};

export const roleLabels: Record<Role, string> = {
  admin: "Administrador",
  gestor: "Gestor",
  operador: "Operador",
};

export interface Actor {
  id: string;
  name: string;
  role: Role;
}

export function can(actor: Pick<Actor, "role">, permission: Permission): boolean {
  return permissionsByRole[actor.role].has(permission);
}

/** Garante a permissão no backend; a interface apenas esconde o que o perfil não pode fazer. */
export function assertCan(actor: Pick<Actor, "role">, permission: Permission): void {
  if (!can(actor, permission)) throw new ForbiddenError();
}

import type { Metadata } from "next";
import { getDb } from "@/db/client";
import { listUsers } from "@/application/users";
import { requireActor } from "@/lib/auth";
import { roleLabels } from "@/domain/permissions";
import { date } from "@/lib/format";
import { Card, PageHeader, Pill, Table, Td, Th } from "@/components/ui";
import { CreateUserForm, UserControls } from "./user-forms";

export const metadata: Metadata = { title: "Usuários" };

export default async function UsersPage() {
  const actor = await requireActor("usuarios:gerenciar");
  const users = await listUsers(await getDb(), actor);

  return (
    <>
      <PageHeader
        title="Usuários"
        description="Somente administradores gerenciam acessos. Contas de demonstração e a própria conta não podem ser alteradas."
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <Table>
          <thead>
            <tr>
              <Th>Usuário</Th>
              <Th>Perfil</Th>
              <Th>Situação</Th>
              <Th>Ações</Th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="align-top">
                <Td>
                  <span className="block font-medium">{user.name}</span>
                  <span className="block text-[13px] text-muted">{user.email}</span>
                  <span className="block text-[12px] text-muted">desde {date(user.createdAt)}</span>
                </Td>
                <Td>{roleLabels[user.role]}</Td>
                <Td>
                  <span className="flex flex-wrap gap-1">
                    {user.active ? <Pill>Ativo</Pill> : <Pill tone="off">Inativo</Pill>}
                    {user.isDemo && <Pill tone="warn">Demo</Pill>}
                  </span>
                </Td>
                <Td>
                  <UserControls
                    id={user.id}
                    role={user.role}
                    active={user.active}
                    locked={user.id === actor.id ? "Sua conta" : user.isDemo ? "Conta protegida" : undefined}
                  />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Card title="Novo usuário" className="self-start">
          <CreateUserForm />
        </Card>
      </div>
    </>
  );
}

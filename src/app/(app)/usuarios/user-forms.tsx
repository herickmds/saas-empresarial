"use client";

import { useEffect, useRef } from "react";
import { createUserAction, updateUserAction } from "@/app/actions";
import { useFormAction } from "@/components/use-form-action";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import type { Role } from "@/domain/permissions";

const roleOptions: { value: Role; label: string }[] = [
  { value: "operador", label: "Operador" },
  { value: "gestor", label: "Gestor" },
  { value: "admin", label: "Administrador" },
];

export function CreateUserForm() {
  const { state, onSubmit, pending } = useFormAction(createUserAction);
  const formRef = useRef<HTMLFormElement>(null);
  const err = state.errors ?? {};
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} onSubmit={onSubmit} className="grid gap-4" noValidate>
      {state.message && <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>}
      <Field label="Nome" name="name" error={err.name}>
        <input id="name" name="name" required className={inputClass} aria-invalid={!!err.name} />
      </Field>
      <Field label="E-mail" name="email" error={err.email} hint="Use um e-mail fictício: os dados da demonstração são apagados todo dia.">
        <input id="email" name="email" type="email" required className={inputClass} aria-invalid={!!err.email} />
      </Field>
      <Field label="Perfil" name="role" error={err.role}>
        <select id="role" name="role" defaultValue="operador" className={inputClass}>
          {roleOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Senha inicial" name="password" error={err.password} hint="Mínimo de 8 caracteres. É guardada com hash bcrypt.">
        <input id="password" name="password" type="password" autoComplete="new-password" required className={inputClass} aria-invalid={!!err.password} />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Criando…" : "Criar usuário"}
      </Button>
    </form>
  );
}

export function UserControls({ id, role, active, locked }: { id: string; role: Role; active: boolean; locked?: string }) {
  const { state, onSubmit, pending } = useFormAction(updateUserAction);
  if (locked) return <span className="text-[13px] text-muted">{locked}</span>;
  return (
    <div className="grid gap-1.5">
      <form onSubmit={onSubmit} className="flex flex-wrap items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <label htmlFor={`perfil-${id}`} className="sr-only">
          Perfil
        </label>
        <select id={`perfil-${id}`} name="perfil" defaultValue={role} className={`${inputClass} h-9 w-auto`}>
          {roleOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary" className="h-9" disabled={pending}>
          Salvar perfil
        </Button>
      </form>
      <form onSubmit={onSubmit}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="ativo" value={active ? "0" : "1"} />
        <Button type="submit" variant={active ? "danger" : "secondary"} className="h-9" disabled={pending}>
          {active ? "Desativar acesso" : "Reativar acesso"}
        </Button>
      </form>
      {state.message && <p className="text-[13px] text-danger">{state.message}</p>}
    </div>
  );
}

"use client";

import { useRef } from "react";
import { loginAction } from "@/app/actions";
import { useFormAction } from "@/components/use-form-action";
import { Alert, Button, Field, inputClass } from "@/components/ui";

interface DemoAccount {
  email: string;
  label: string;
  description: string;
}

export function LoginForm({ demoAccounts, demoPassword }: { demoAccounts: DemoAccount[]; demoPassword: string }) {
  const { state, onSubmit, pending } = useFormAction(loginAction);
  const emailRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  function fill(email: string) {
    if (emailRef.current) emailRef.current.value = email;
    if (passwordRef.current) passwordRef.current.value = demoPassword;
  }

  return (
    <div className="grid gap-6">
      <form onSubmit={onSubmit} className="grid gap-4" noValidate>
        {state.message && <Alert>{state.message}</Alert>}
        <Field label="E-mail" name="email" error={state.errors?.email}>
          <input ref={emailRef} id="email" name="email" type="email" autoComplete="username" required className={inputClass} aria-invalid={!!state.errors?.email} />
        </Field>
        <Field label="Senha" name="password" error={state.errors?.password}>
          <input ref={passwordRef} id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} aria-invalid={!!state.errors?.password} />
        </Field>
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Entrando…" : "Entrar"}
        </Button>
      </form>

      <div>
        <p className="text-sm font-medium text-ink">Contas de demonstração</p>
        <p className="mt-1 text-[13px] text-muted">
          Senha <code className="rounded bg-paper px-1 py-0.5 text-ink">{demoPassword}</code>. Clique para preencher.
        </p>
        <ul className="mt-3 grid gap-2">
          {demoAccounts.map((account) => (
            <li key={account.email}>
              <button
                type="button"
                onClick={() => fill(account.email)}
                className="w-full rounded-md bg-white px-3 py-2.5 text-left ring-1 ring-line transition-colors hover:ring-brand"
              >
                <span className="block text-sm font-medium text-ink">{account.label}</span>
                <span className="block text-[13px] text-muted">{account.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

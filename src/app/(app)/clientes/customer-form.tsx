"use client";

import { saveCustomerAction } from "@/app/actions";
import { useFormAction } from "@/components/use-form-action";
import { Alert, Button, ButtonLink, Field, inputClass } from "@/components/ui";

export interface CustomerValues {
  name: string;
  document: string;
  email: string;
  city: string;
  creditLimit: string;
}

export function CustomerForm({ id, initial }: { id?: string; initial?: CustomerValues }) {
  const { state, onSubmit, pending } = useFormAction(saveCustomerAction);
  const err = state.errors ?? {};

  return (
    <form onSubmit={onSubmit} className="grid max-w-2xl gap-5 rounded-lg bg-white p-6 ring-1 ring-line" noValidate>
      {id && <input type="hidden" name="id" value={id} />}
      {state.message && <Alert>{state.message}</Alert>}
      <Field label="Razão social" name="name" error={err.name}>
        <input id="name" name="name" defaultValue={initial?.name} required className={inputClass} aria-invalid={!!err.name} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="CNPJ" name="document" error={err.document}>
          <input id="document" name="document" defaultValue={initial?.document} inputMode="numeric" required className={inputClass} aria-invalid={!!err.document} />
        </Field>
        <Field label="Cidade" name="city" error={err.city}>
          <input id="city" name="city" defaultValue={initial?.city} required className={inputClass} aria-invalid={!!err.city} />
        </Field>
        <Field label="E-mail" name="email" error={err.email}>
          <input id="email" name="email" type="email" defaultValue={initial?.email} required className={inputClass} aria-invalid={!!err.email} />
        </Field>
        <Field label="Limite de crédito (R$)" name="creditLimit" error={err.creditLimit} hint="Ex.: 50.000,00">
          <input id="creditLimit" name="creditLimit" defaultValue={initial?.creditLimit} inputMode="decimal" required className={inputClass} aria-invalid={!!err.creditLimit} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </Button>
        <ButtonLink variant="ghost" href="/clientes">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}

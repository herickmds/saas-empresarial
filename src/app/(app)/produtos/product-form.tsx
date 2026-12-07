"use client";

import { saveProductAction } from "@/app/actions";
import { useFormAction } from "@/components/use-form-action";
import { Alert, Button, ButtonLink, Field, inputClass } from "@/components/ui";

export interface ProductValues {
  sku: string;
  name: string;
  price: string;
  stock: string;
}

export function ProductForm({ id, initial }: { id?: string; initial?: ProductValues }) {
  const { state, onSubmit, pending } = useFormAction(saveProductAction);
  const err = state.errors ?? {};

  return (
    <form onSubmit={onSubmit} className="grid max-w-2xl gap-5 rounded-lg bg-white p-6 ring-1 ring-line" noValidate>
      {id && <input type="hidden" name="id" value={id} />}
      {state.message && <Alert>{state.message}</Alert>}
      <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
        <Field label="SKU" name="sku" error={err.sku}>
          <input id="sku" name="sku" defaultValue={initial?.sku} required className={`${inputClass} uppercase`} aria-invalid={!!err.sku} />
        </Field>
        <Field label="Nome" name="name" error={err.name}>
          <input id="name" name="name" defaultValue={initial?.name} required className={inputClass} aria-invalid={!!err.name} />
        </Field>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Preço (R$)" name="price" error={err.price} hint="Ex.: 189,90">
          <input id="price" name="price" defaultValue={initial?.price} inputMode="decimal" required className={inputClass} aria-invalid={!!err.price} />
        </Field>
        <Field label="Estoque (unidades)" name="stock" error={err.stock}>
          <input id="stock" name="stock" type="number" min={0} step={1} defaultValue={initial?.stock} required className={inputClass} aria-invalid={!!err.stock} />
        </Field>
      </div>
      <p className="text-[13px] text-muted">Alterar o preço não muda pedidos já criados: cada item guarda o preço do momento.</p>
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </Button>
        <ButtonLink variant="ghost" href="/produtos">
          Cancelar
        </ButtonLink>
      </div>
    </form>
  );
}

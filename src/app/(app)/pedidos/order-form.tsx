"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { saveOrderAction } from "@/app/actions";
import { useFormAction } from "@/components/use-form-action";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import { money } from "@/lib/format";

interface ProductOption {
  id: string;
  name: string;
  sku: string;
  priceCents: number;
  stock: number;
}

interface Line {
  key: number;
  productId: string;
  quantity: number;
}

export interface OrderFormProps {
  id?: string;
  customers: { id: string; name: string }[];
  products: ProductOption[];
  initial?: { customerId: string; notes: string; items: { productId: string; quantity: number }[] };
}

let nextKey = 1;

export function OrderForm({ id, customers, products, initial }: OrderFormProps) {
  const { state, onSubmit, pending } = useFormAction(saveOrderAction);
  const [customerId, setCustomerId] = useState(initial?.customerId ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [lines, setLines] = useState<Line[]>(() =>
    initial?.items.length
      ? initial.items.map((item) => ({ key: nextKey++, ...item }))
      : [{ key: nextKey++, productId: "", quantity: 1 }],
  );

  const byId = new Map(products.map((p) => [p.id, p]));
  const total = lines.reduce((sum, line) => sum + (byId.get(line.productId)?.priceCents ?? 0) * line.quantity, 0);
  const payload = JSON.stringify({
    customerId,
    notes,
    items: lines.filter((line) => line.productId).map(({ productId, quantity }) => ({ productId, quantity })),
  });

  function update(key: number, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-6">
      {id && <input type="hidden" name="id" value={id} />}
      <input type="hidden" name="payload" value={payload} />
      {state.message && <Alert>{state.message}</Alert>}

      <div className="grid gap-4 rounded-lg bg-white p-5 ring-1 ring-line sm:grid-cols-2">
        <Field label="Cliente" name="customerId" error={state.errors?.customerId}>
          <select
            id="customerId"
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            className={inputClass}
            aria-invalid={!!state.errors?.customerId}
          >
            <option value="">Selecione…</option>
            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Observações" name="notes" error={state.errors?.notes} hint="Opcional. Até 500 caracteres.">
          <input id="notes" value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} className={inputClass} />
        </Field>
      </div>

      <section className="rounded-lg bg-white ring-1 ring-line">
        <header className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-[15px] font-semibold">Itens</h2>
          <Button variant="ghost" onClick={() => setLines((current) => [...current, { key: nextKey++, productId: "", quantity: 1 }])}>
            <Plus className="h-4 w-4" aria-hidden="true" /> Adicionar item
          </Button>
        </header>
        <ul className="divide-y divide-line">
          {lines.map((line, index) => {
            const product = byId.get(line.productId);
            return (
              <li key={line.key} className="grid items-start gap-3 px-5 py-4 sm:grid-cols-[1fr_7rem_8rem_auto]">
                <div className="grid gap-1.5">
                  <label htmlFor={`produto-${line.key}`} className="text-sm font-medium">
                    Produto {index + 1}
                  </label>
                  <select
                    id={`produto-${line.key}`}
                    value={line.productId}
                    onChange={(event) => update(line.key, { productId: event.target.value })}
                    className={inputClass}
                  >
                    <option value="">Selecione…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.sku} · {p.name}
                      </option>
                    ))}
                  </select>
                  {product && (
                    <p className="text-[13px] text-muted">
                      {money(product.priceCents)} por unidade · {product.stock} em estoque
                    </p>
                  )}
                </div>
                <div className="grid gap-1.5">
                  <label htmlFor={`quantidade-${line.key}`} className="text-sm font-medium">
                    Quantidade
                  </label>
                  <input
                    id={`quantidade-${line.key}`}
                    type="number"
                    min={1}
                    step={1}
                    inputMode="numeric"
                    value={line.quantity}
                    onChange={(event) => update(line.key, { quantity: Math.max(1, Math.floor(Number(event.target.value) || 1)) })}
                    className={inputClass}
                  />
                </div>
                <p className="text-right text-sm font-medium tabular-nums sm:pt-9">
                  {product ? money(product.priceCents * line.quantity) : "—"}
                </p>
                <Button
                  variant="ghost"
                  className="justify-self-end sm:mt-7"
                  aria-label={`Remover produto ${index + 1}`}
                  disabled={lines.length === 1}
                  onClick={() => setLines((current) => current.filter((l) => l.key !== line.key))}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
        {state.errors?.items && <p className="px-5 pb-3 text-[13px] text-danger">{state.errors.items}</p>}
        <footer className="flex items-center justify-between border-t border-line px-5 py-3.5">
          <span className="text-sm text-muted">Total estimado (preços do cadastro)</span>
          <span className="text-lg font-semibold tabular-nums">{money(total)}</span>
        </footer>
      </section>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" variant="secondary" disabled={pending}>
          Salvar rascunho
        </Button>
        <Button type="submit" name="enviar" value="1" disabled={pending}>
          {pending ? "Salvando…" : "Salvar e enviar para aprovação"}
        </Button>
      </div>
    </form>
  );
}

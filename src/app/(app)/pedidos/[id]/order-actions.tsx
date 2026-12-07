"use client";

import { useState } from "react";
import { orderTransitionAction } from "@/app/actions";
import { useFormAction } from "@/components/use-form-action";
import { Alert, Button, ButtonLink, inputClass } from "@/components/ui";

export interface AllowedActions {
  edit: boolean;
  submit: boolean;
  approve: boolean;
  invoice: boolean;
  cancel: boolean;
  approveBlockedReason?: string;
}

export function OrderActions({ id, allowed }: { id: string; allowed: AllowedActions }) {
  const { state, onSubmit, pending } = useFormAction(orderTransitionAction);
  const [cancelling, setCancelling] = useState(false);
  const any = allowed.edit || allowed.submit || allowed.approve || allowed.invoice || allowed.cancel;

  if (!any && !allowed.approveBlockedReason) return null;

  return (
    <div className="grid gap-3">
      {state.message && <Alert>{state.message}</Alert>}
      {allowed.approveBlockedReason && <Alert tone="info">{allowed.approveBlockedReason}</Alert>}
      <form onSubmit={onSubmit} className="flex flex-wrap gap-2">
        <input type="hidden" name="id" value={id} />
        {allowed.edit && (
          <ButtonLink variant="secondary" href={`/pedidos/${id}/editar`}>
            Editar
          </ButtonLink>
        )}
        {allowed.submit && (
          <Button type="submit" name="acao" value="enviar" disabled={pending}>
            Enviar para aprovação
          </Button>
        )}
        {allowed.approve && (
          <Button type="submit" name="acao" value="aprovar" disabled={pending}>
            Aprovar
          </Button>
        )}
        {allowed.invoice && (
          <Button type="submit" name="acao" value="faturar" disabled={pending}>
            Faturar
          </Button>
        )}
        {allowed.cancel && !cancelling && (
          <Button variant="danger" onClick={() => setCancelling(true)} disabled={pending}>
            Cancelar pedido
          </Button>
        )}
      </form>

      {allowed.cancel && cancelling && (
        <form onSubmit={onSubmit} className="grid gap-3 rounded-lg bg-white p-4 ring-1 ring-danger/30">
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="acao" value="cancelar" />
          <label htmlFor="motivo" className="text-sm font-medium">
            Motivo do cancelamento
          </label>
          <textarea id="motivo" name="motivo" required minLength={5} maxLength={300} rows={2} className={`${inputClass} h-auto py-2`} />
          {state.errors?.reason && <p className="text-[13px] text-danger">{state.errors.reason}</p>}
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={pending}>
              Confirmar cancelamento
            </Button>
            <Button variant="ghost" onClick={() => setCancelling(false)}>
              Voltar
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import type { FormState } from "@/app/actions";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

/**
 * Envia o formulário para uma server action sem o reset automático do React 19,
 * para que os campos preenchidos continuem lá quando a validação falha.
 */
export function useFormAction(action: Action) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(action, {});

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  }

  return { state, onSubmit, pending };
}

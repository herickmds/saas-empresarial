"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb } from "@/db/client";
import {
  cancelInputSchema,
  customerInputSchema,
  fieldErrors,
  loginSchema,
  orderInputSchema,
  productInputSchema,
  userInputSchema,
} from "@/application/schemas";
import { approveOrder, cancelOrder, createOrder, invoiceOrder, submitOrder, updateDraft } from "@/application/orders";
import { saveCustomer, saveProduct, setCustomerActive, setProductActive } from "@/application/catalog";
import { authenticate, changeRole, createUser, setUserActive } from "@/application/users";
import { DomainError } from "@/domain/errors";
import { endSession, requireActor, startSession } from "@/lib/auth";

export interface FormState {
  ok?: boolean;
  message?: string;
  errors?: Record<string, string>;
}

/** Converte erros esperados em mensagens para o formulário; erros inesperados sobem para a página de erro. */
function asFormState(error: unknown): FormState {
  if (error instanceof z.ZodError) return { errors: fieldErrors(error), message: "Revise os campos destacados." };
  if (error instanceof DomainError) return { message: error.message };
  throw error;
}

/* ------------------------------ Sessão ------------------------------ */

export async function loginAction(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  const user = await authenticate(await getDb(), parsed.data.email, parsed.data.password);
  if (!user) return { message: "E-mail ou senha incorretos." };
  await startSession(user);
  redirect("/dashboard");
}

export async function logoutAction() {
  await endSession();
  redirect("/login");
}

/* ------------------------------ Pedidos ----------------------------- */

export async function saveOrderAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor("pedidos:criar");
  const id = formData.get("id")?.toString() || undefined;
  let orderId: string;
  try {
    const input = orderInputSchema.parse(JSON.parse(String(formData.get("payload") ?? "{}")));
    const db = await getDb();
    const order = id ? await updateDraft(db, actor, id, input) : await createOrder(db, actor, input);
    orderId = order.id;
    if (formData.get("enviar") === "1") await submitOrder(db, actor, order.id);
  } catch (error) {
    return asFormState(error);
  }
  revalidatePath("/pedidos");
  redirect(`/pedidos/${orderId}`);
}

export async function orderTransitionAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor("pedidos:ler");
  const id = String(formData.get("id"));
  const action = String(formData.get("acao"));
  try {
    const db = await getDb();
    if (action === "enviar") await submitOrder(db, actor, id);
    else if (action === "aprovar") await approveOrder(db, actor, id);
    else if (action === "faturar") await invoiceOrder(db, actor, id);
    else if (action === "cancelar") {
      const { reason } = cancelInputSchema.parse({ reason: formData.get("motivo") });
      await cancelOrder(db, actor, id, reason);
    } else return { message: "Ação desconhecida." };
  } catch (error) {
    return asFormState(error);
  }
  revalidatePath(`/pedidos/${id}`);
  revalidatePath("/pedidos");
  return { ok: true };
}

/* ------------------------- Clientes e produtos ------------------------ */

export async function saveCustomerAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor("clientes:gerenciar");
  const id = formData.get("id")?.toString() || undefined;
  try {
    await saveCustomer(await getDb(), actor, customerInputSchema.parse(Object.fromEntries(formData)), id);
  } catch (error) {
    return asFormState(error);
  }
  revalidatePath("/clientes");
  redirect("/clientes?salvo=1");
}

export async function toggleCustomerAction(formData: FormData) {
  const actor = await requireActor("clientes:gerenciar");
  await setCustomerActive(await getDb(), actor, String(formData.get("id")), formData.get("ativo") === "1");
  revalidatePath("/clientes");
}

export async function saveProductAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor("produtos:gerenciar");
  const id = formData.get("id")?.toString() || undefined;
  try {
    await saveProduct(await getDb(), actor, productInputSchema.parse(Object.fromEntries(formData)), id);
  } catch (error) {
    return asFormState(error);
  }
  revalidatePath("/produtos");
  redirect("/produtos?salvo=1");
}

export async function toggleProductAction(formData: FormData) {
  const actor = await requireActor("produtos:gerenciar");
  await setProductActive(await getDb(), actor, String(formData.get("id")), formData.get("ativo") === "1");
  revalidatePath("/produtos");
}

/* ------------------------------ Usuários ----------------------------- */

export async function createUserAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor("usuarios:gerenciar");
  try {
    await createUser(await getDb(), actor, userInputSchema.parse(Object.fromEntries(formData)));
  } catch (error) {
    return asFormState(error);
  }
  revalidatePath("/usuarios");
  return { ok: true, message: "Usuário criado." };
}

export async function updateUserAction(_: FormState, formData: FormData): Promise<FormState> {
  const actor = await requireActor("usuarios:gerenciar");
  const id = String(formData.get("id"));
  try {
    const db = await getDb();
    const role = formData.get("perfil");
    if (role) await changeRole(db, actor, id, z.enum(["admin", "gestor", "operador"]).parse(role));
    const active = formData.get("ativo");
    if (active) await setUserActive(db, actor, id, active === "1");
  } catch (error) {
    return asFormState(error);
  }
  revalidatePath("/usuarios");
  return { ok: true };
}

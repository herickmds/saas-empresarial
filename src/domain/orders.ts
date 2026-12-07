import { BusinessRuleError, ForbiddenError } from "./errors";
import type { Actor } from "./permissions";

export type OrderStatus = "rascunho" | "aguardando_aprovacao" | "aprovado" | "faturado" | "cancelado";

export const statusLabels: Record<OrderStatus, string> = {
  rascunho: "Rascunho",
  aguardando_aprovacao: "Aguardando aprovação",
  aprovado: "Aprovado",
  faturado: "Faturado",
  cancelado: "Cancelado",
};

/** Transições permitidas da máquina de estados do pedido. */
const transitions: Record<OrderStatus, OrderStatus[]> = {
  rascunho: ["aguardando_aprovacao", "cancelado"],
  aguardando_aprovacao: ["aprovado", "cancelado"],
  aprovado: ["faturado", "cancelado"],
  faturado: [],
  cancelado: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return transitions[from].includes(to);
}

export function assertTransition(from: OrderStatus, to: OrderStatus): void {
  if (!canTransition(from, to)) {
    throw new BusinessRuleError(
      `Um pedido "${statusLabels[from]}" não pode passar para "${statusLabels[to]}".`,
      "transicao_invalida",
    );
  }
}

export interface ItemInput {
  productId: string;
  quantity: number;
}

export interface PricedItem extends ItemInput {
  unitPriceCents: number;
}

export function orderTotalCents(items: PricedItem[]): number {
  return items.reduce((total, item) => total + item.quantity * item.unitPriceCents, 0);
}

/** Itens do pedido: ao menos um, quantidades inteiras positivas e sem produto repetido. */
export function validateItems(items: ItemInput[]): void {
  if (items.length === 0) {
    throw new BusinessRuleError("O pedido precisa de pelo menos um item.", "pedido_sem_itens");
  }
  const seen = new Set<string>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new BusinessRuleError("A quantidade de cada item deve ser um número inteiro maior que zero.", "quantidade_invalida");
    }
    if (seen.has(item.productId)) {
      throw new BusinessRuleError("O mesmo produto aparece mais de uma vez no pedido.", "item_duplicado");
    }
    seen.add(item.productId);
  }
}

/** Só o autor de um rascunho pode editá-lo ou enviá-lo; gestores e admins podem agir em qualquer rascunho. */
export function assertCanEditDraft(actor: Actor, createdById: string): void {
  if (actor.role === "operador" && actor.id !== createdById) {
    throw new ForbiddenError("Operadores só podem alterar os próprios pedidos.");
  }
}

/** Segregação de funções: quem criou o pedido não pode aprová-lo. */
export function assertNotSelfApproval(actor: Actor, createdById: string): void {
  if (actor.id === createdById) {
    throw new BusinessRuleError("Quem criou o pedido não pode aprová-lo.", "autoaprovacao");
  }
}

/**
 * Limite de crédito: a soma dos pedidos aprovados e ainda não faturados do cliente,
 * mais o pedido em aprovação, não pode passar do limite.
 */
export function assertWithinCreditLimit(params: {
  creditLimitCents: number;
  openApprovedCents: number;
  orderTotalCents: number;
}): void {
  const exposure = params.openApprovedCents + params.orderTotalCents;
  if (exposure > params.creditLimitCents) {
    const available = Math.max(params.creditLimitCents - params.openApprovedCents, 0);
    throw new BusinessRuleError(
      `Limite de crédito insuficiente: disponível ${formatCents(available)}, pedido ${formatCents(params.orderTotalCents)}.`,
      "limite_de_credito",
    );
  }
}

/** Estoque: cada item precisa de saldo suficiente no momento da aprovação. */
export function assertStockAvailable(
  items: { productName: string; quantity: number; stock: number }[],
): void {
  const missing = items.filter((item) => item.quantity > item.stock);
  if (missing.length > 0) {
    const list = missing.map((item) => `${item.productName} (pedido ${item.quantity}, estoque ${item.stock})`).join("; ");
    throw new BusinessRuleError(`Estoque insuficiente: ${list}.`, "estoque_insuficiente");
  }
}

export function assertCancelReason(reason: string | undefined): string {
  const trimmed = reason?.trim() ?? "";
  if (trimmed.length < 5) {
    throw new BusinessRuleError("Informe o motivo do cancelamento (mínimo de 5 caracteres).", "motivo_obrigatorio");
  }
  return trimmed;
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

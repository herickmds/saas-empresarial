import { describe, expect, it } from "vitest";
import {
  assertCanEditDraft,
  assertCancelReason,
  assertNotSelfApproval,
  assertStockAvailable,
  assertTransition,
  assertWithinCreditLimit,
  canTransition,
  orderTotalCents,
  validateItems,
} from "./orders";
import { assertCan, can } from "./permissions";
import { formatCnpj, isValidCnpj } from "./cnpj";
import { BusinessRuleError, ForbiddenError } from "./errors";

const operador = { id: "u-op", name: "Op", role: "operador" as const };
const gestor = { id: "u-ge", name: "Ge", role: "gestor" as const };

describe("máquina de estados do pedido", () => {
  it("permite o fluxo rascunho → aguardando → aprovado → faturado", () => {
    expect(canTransition("rascunho", "aguardando_aprovacao")).toBe(true);
    expect(canTransition("aguardando_aprovacao", "aprovado")).toBe(true);
    expect(canTransition("aprovado", "faturado")).toBe(true);
  });

  it("bloqueia pular etapas e alterar pedidos finalizados", () => {
    expect(canTransition("rascunho", "aprovado")).toBe(false);
    expect(canTransition("faturado", "cancelado")).toBe(false);
    expect(() => assertTransition("cancelado", "aprovado")).toThrow(BusinessRuleError);
  });
});

describe("itens e total", () => {
  it("soma quantidade × preço unitário", () => {
    expect(
      orderTotalCents([
        { productId: "a", quantity: 2, unitPriceCents: 1050 },
        { productId: "b", quantity: 1, unitPriceCents: 999 },
      ]),
    ).toBe(3099);
  });

  it("exige ao menos um item, quantidade inteira positiva e sem repetição", () => {
    expect(() => validateItems([])).toThrow(/pelo menos um item/);
    expect(() => validateItems([{ productId: "a", quantity: 0 }])).toThrow(/quantidade/);
    expect(() => validateItems([{ productId: "a", quantity: 1.5 }])).toThrow(/quantidade/);
    expect(() =>
      validateItems([
        { productId: "a", quantity: 1 },
        { productId: "a", quantity: 2 },
      ]),
    ).toThrow(/mais de uma vez/);
  });
});

describe("regras de aprovação", () => {
  it("impede que o autor aprove o próprio pedido", () => {
    expect(() => assertNotSelfApproval(gestor, gestor.id)).toThrow(/não pode aprová-lo/);
    expect(() => assertNotSelfApproval(gestor, operador.id)).not.toThrow();
  });

  it("respeita o limite de crédito considerando pedidos aprovados em aberto", () => {
    expect(() =>
      assertWithinCreditLimit({ creditLimitCents: 100_000, openApprovedCents: 60_000, orderTotalCents: 40_000 }),
    ).not.toThrow();
    expect(() =>
      assertWithinCreditLimit({ creditLimitCents: 100_000, openApprovedCents: 60_000, orderTotalCents: 40_001 }),
    ).toThrow(/Limite de crédito insuficiente/);
  });

  it("aponta os itens sem estoque", () => {
    expect(() =>
      assertStockAvailable([
        { productName: "Caixa", quantity: 5, stock: 10 },
        { productName: "Fita", quantity: 3, stock: 1 },
      ]),
    ).toThrow(/Fita \(pedido 3, estoque 1\)/);
  });

  it("exige motivo de cancelamento", () => {
    expect(() => assertCancelReason("  ")).toThrow(/motivo/);
    expect(assertCancelReason("  Cliente desistiu ")).toBe("Cliente desistiu");
  });
});

describe("permissões por perfil", () => {
  it("operador cria pedidos mas não aprova", () => {
    expect(can(operador, "pedidos:criar")).toBe(true);
    expect(can(operador, "pedidos:aprovar")).toBe(false);
    expect(() => assertCan(operador, "usuarios:gerenciar")).toThrow(ForbiddenError);
  });

  it("operador só altera os próprios rascunhos; gestor altera qualquer um", () => {
    expect(() => assertCanEditDraft(operador, "outro")).toThrow(ForbiddenError);
    expect(() => assertCanEditDraft(operador, operador.id)).not.toThrow();
    expect(() => assertCanEditDraft(gestor, "outro")).not.toThrow();
  });
});

describe("CNPJ", () => {
  it("valida dígitos verificadores", () => {
    expect(isValidCnpj("11.222.333/0001-81")).toBe(true);
    expect(isValidCnpj("11.222.333/0001-82")).toBe(false);
    expect(isValidCnpj("11111111111111")).toBe(false);
  });

  it("formata com máscara", () => {
    expect(formatCnpj("11222333000181")).toBe("11.222.333/0001-81");
  });
});

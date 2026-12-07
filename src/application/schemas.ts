import { z } from "zod";
import { isValidCnpj, normalizeCnpj } from "@/domain/cnpj";

/** Valores monetários chegam em reais (ex.: "1.234,56" ou 1234.56) e são guardados em centavos. */
const moneyToCents = z
  .union([z.number(), z.string()])
  .transform((value, ctx) => {
    if (typeof value === "string" && value.trim() === "") {
      ctx.addIssue({ code: "custom", message: "Informe um valor." });
      return z.NEVER;
    }
    const numeric =
      typeof value === "number" ? value : Number(value.replace(/\s|R\$/g, "").replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(numeric) || numeric < 0) {
      ctx.addIssue({ code: "custom", message: "Informe um valor válido." });
      return z.NEVER;
    }
    return Math.round(numeric * 100);
  });

export const orderInputSchema = z.object({
  customerId: z.uuid({ message: "Selecione um cliente." }),
  notes: z.string().trim().max(500, "Máximo de 500 caracteres.").optional().transform((v) => v || null),
  items: z
    .array(
      z.object({
        productId: z.uuid({ message: "Produto inválido." }),
        quantity: z.coerce.number().int("Quantidade inteira.").positive("Quantidade maior que zero."),
      }),
    )
    .min(1, "Adicione pelo menos um item."),
});
export type OrderInput = z.infer<typeof orderInputSchema>;

export const cancelInputSchema = z.object({
  reason: z.string().trim().min(5, "Informe o motivo (mínimo de 5 caracteres).").max(300),
});

export const customerInputSchema = z.object({
  name: z.string().trim().min(3, "Informe a razão social.").max(120),
  document: z
    .string()
    .transform(normalizeCnpj)
    .refine(isValidCnpj, "CNPJ inválido."),
  email: z.email("E-mail inválido.").max(120),
  city: z.string().trim().min(2, "Informe a cidade.").max(80),
  creditLimit: moneyToCents,
});
export type CustomerInput = z.infer<typeof customerInputSchema>;

export const productInputSchema = z.object({
  sku: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9-]{3,30}$/, "SKU com 3 a 30 caracteres: letras, números e hífen."),
  name: z.string().trim().min(3, "Informe o nome.").max(120),
  price: moneyToCents,
  stock: z.coerce.number().int("Estoque inteiro.").min(0, "Estoque não pode ser negativo."),
});
export type ProductInput = z.infer<typeof productInputSchema>;

export const userInputSchema = z.object({
  name: z.string().trim().min(3, "Informe o nome.").max(80),
  email: z.email("E-mail inválido.").max(120).transform((v) => v.toLowerCase()),
  role: z.enum(["admin", "gestor", "operador"]),
  password: z.string().min(8, "A senha precisa de pelo menos 8 caracteres.").max(72),
});
export type UserInput = z.infer<typeof userInputSchema>;

export const loginSchema = z.object({
  email: z.email("E-mail inválido.").transform((v) => v.toLowerCase()),
  password: z.string().min(1, "Informe a senha."),
});

/** Converte erros do zod em um objeto campo → mensagem para formulários e respostas da API. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    result[key] ??= issue.message;
  }
  return result;
}

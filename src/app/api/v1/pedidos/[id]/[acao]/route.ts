import { approveOrder, cancelOrder, invoiceOrder, submitOrder } from "@/application/orders";
import { cancelInputSchema } from "@/application/schemas";
import { NotFoundError } from "@/domain/errors";
import { route } from "@/lib/api";

type Params = { id: string; acao: string };

/** Transições do pedido: POST /api/v1/pedidos/{id}/enviar | aprovar | faturar | cancelar */
export const POST = route<Params>(async ({ request, db, actor, params }) => {
  switch (params.acao) {
    case "enviar":
      return submitOrder(db, actor, params.id);
    case "aprovar":
      return approveOrder(db, actor, params.id);
    case "faturar":
      return invoiceOrder(db, actor, params.id);
    case "cancelar": {
      const { reason } = cancelInputSchema.parse({ reason: ((await request.json()) as { motivo?: string }).motivo });
      return cancelOrder(db, actor, params.id, reason);
    }
    default:
      throw new NotFoundError("Ação");
  }
});

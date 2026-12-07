import { getOrder, updateDraft } from "@/application/orders";
import { orderInputSchema } from "@/application/schemas";
import { route } from "@/lib/api";

type Params = { id: string };

export const GET = route<Params>(async ({ db, actor, params }) => getOrder(db, actor, params.id));

export const PUT = route<Params>(async ({ request, db, actor, params }) =>
  updateDraft(db, actor, params.id, orderInputSchema.parse(await request.json())),
);

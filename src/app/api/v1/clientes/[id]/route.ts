import { getCustomer, saveCustomer } from "@/application/catalog";
import { customerInputSchema } from "@/application/schemas";
import { route } from "@/lib/api";

type Params = { id: string };

export const GET = route<Params>(async ({ db, actor, params }) => getCustomer(db, actor, params.id));

export const PUT = route<Params>(async ({ request, db, actor, params }) =>
  saveCustomer(db, actor, customerInputSchema.parse(await request.json()), params.id),
);

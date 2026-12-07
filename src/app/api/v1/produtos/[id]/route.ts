import { getProduct, saveProduct } from "@/application/catalog";
import { productInputSchema } from "@/application/schemas";
import { route } from "@/lib/api";

type Params = { id: string };

export const GET = route<Params>(async ({ db, actor, params }) => getProduct(db, actor, params.id));

export const PUT = route<Params>(async ({ request, db, actor, params }) =>
  saveProduct(db, actor, productInputSchema.parse(await request.json()), params.id),
);

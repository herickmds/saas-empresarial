import { listProducts, saveProduct } from "@/application/catalog";
import { productInputSchema } from "@/application/schemas";
import { route } from "@/lib/api";

export const GET = route(async ({ request, db, actor }) =>
  listProducts(db, actor, request.nextUrl.searchParams.get("busca") ?? undefined),
);

export const POST = route(async ({ request, db, actor }) =>
  saveProduct(db, actor, productInputSchema.parse(await request.json())),
201);

import { listCustomers, saveCustomer } from "@/application/catalog";
import { customerInputSchema } from "@/application/schemas";
import { route } from "@/lib/api";

export const GET = route(async ({ request, db, actor }) =>
  listCustomers(db, actor, request.nextUrl.searchParams.get("busca") ?? undefined),
);

export const POST = route(async ({ request, db, actor }) =>
  saveCustomer(db, actor, customerInputSchema.parse(await request.json())),
201);

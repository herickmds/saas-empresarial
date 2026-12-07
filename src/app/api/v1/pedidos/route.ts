import { z } from "zod";
import { createOrder, listOrders } from "@/application/orders";
import { orderInputSchema } from "@/application/schemas";
import { orderStatusEnum } from "@/db/schema";
import { pageParam, route } from "@/lib/api";

export const GET = route(async ({ request, db, actor }) => {
  const status = z.enum(orderStatusEnum.enumValues).optional().parse(request.nextUrl.searchParams.get("status") ?? undefined);
  return listOrders(db, actor, { status, page: pageParam(request) });
});

export const POST = route(async ({ request, db, actor }) => {
  return createOrder(db, actor, orderInputSchema.parse(await request.json()));
}, 201);

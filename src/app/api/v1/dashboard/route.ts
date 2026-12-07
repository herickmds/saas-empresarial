import { getDashboard } from "@/application/dashboard";
import { route } from "@/lib/api";

export const GET = route(async ({ db, actor }) => getDashboard(db, actor));

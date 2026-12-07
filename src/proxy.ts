import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/session";

/**
 * Barreira inicial: redireciona visitantes sem sessão válida para o login.
 * A autorização de verdade acontece no servidor, em cada página e caso de uso.
 */
export async function proxy(request: NextRequest) {
  const claims = await verifyToken(request.cookies.get(SESSION_COOKIE)?.value);
  const { pathname } = request.nextUrl;

  if (pathname === "/login") {
    return claims ? NextResponse.redirect(new URL("/dashboard", request.url)) : NextResponse.next();
  }
  if (!claims) {
    const url = new URL("/login", request.url);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/dashboard/:path*", "/pedidos/:path*", "/clientes/:path*", "/produtos/:path*", "/usuarios/:path*"],
};

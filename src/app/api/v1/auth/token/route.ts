import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db/client";
import { authenticate } from "@/application/users";
import { loginSchema } from "@/application/schemas";
import { toResponse } from "@/lib/api";
import { SESSION_HOURS, signToken } from "@/lib/session";

/** Troca e-mail e senha por um token Bearer (JWT HS256) válido por 8 horas. */
export async function POST(request: NextRequest) {
  try {
    const input = loginSchema.parse(await request.json());
    const user = await authenticate(await getDb(), input.email, input.password);
    if (!user) {
      return NextResponse.json({ erro: { codigo: "credenciais_invalidas", mensagem: "E-mail ou senha incorretos." } }, { status: 401 });
    }
    const token = await signToken({ sub: user.id, name: user.name, role: user.role });
    return NextResponse.json({
      dados: {
        token,
        tipo: "Bearer",
        expiraEmSegundos: SESSION_HOURS * 3600,
        usuario: { id: user.id, nome: user.name, perfil: user.role },
      },
    });
  } catch (error) {
    return toResponse(error);
  }
}

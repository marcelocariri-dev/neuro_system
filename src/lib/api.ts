import { NextResponse } from "next/server";
import { registrarRequisicao } from "./db";
import { MSG } from "./schema";
import { COOKIE_SESSAO, lerCookie, verificarToken } from "./sessao";

export function erro(mensagem: string, status: number) {
  return NextResponse.json({ erro: mensagem }, { status });
}

/** Retorna o id da sessão, ou null se o cookie estiver ausente/inválido. */
export async function sessaoDaRequisicao(req: Request): Promise<string | null> {
  const token = lerCookie(req.headers.get("cookie"), COOKIE_SESSAO);
  const payload = await verificarToken(token, process.env.SESSION_SECRET);
  return payload?.sid ?? null;
}

export const naoAutorizado = () => erro(MSG.naoAutorizado, 401);

export function limitePorMinuto(): number {
  const n = Number(process.env.RATE_LIMIT_POR_MINUTO);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 10;
}

/** true se a requisição pode seguir; false se excedeu o limite. */
export const dentroDoLimite = (sid: string) => registrarRequisicao(sid, limitePorMinuto());

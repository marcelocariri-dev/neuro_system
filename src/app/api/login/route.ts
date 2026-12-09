import { erro } from "@/lib/api";
import { loginSchema } from "@/lib/schema";
import { COOKIE_SESSAO, DURACAO_SESSAO_S, criarToken, senhaConfere } from "@/lib/sessao";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  const p = loginSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return erro("Informe a senha.", 400);
  const segredo = process.env.SESSION_SECRET;
  if (!segredo || segredo.length < 32 || !process.env.APP_PASSWORD) {
    console.error("login_config_ausente");
    return erro("O acesso ainda não foi configurado. Fale com quem instalou o sistema.", 500);
  }
  if (!(await senhaConfere(p.data.senha, process.env.APP_PASSWORD))) {
    await new Promise((r) => setTimeout(r, 600));
    return erro("Senha incorreta.", 401);
  }
  const token = await criarToken(segredo, crypto.randomUUID());
  const resp = NextResponse.json({ ok: true });
  resp.cookies.set(COOKIE_SESSAO, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: DURACAO_SESSAO_S,
  });
  return resp;
}

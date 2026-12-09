import { erro, naoAutorizado, sessaoDaRequisicao } from "@/lib/api";
import { favoritar } from "@/lib/db";
import { favoritarSchema, MSG } from "@/lib/schema";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await sessaoDaRequisicao(req))) return naoAutorizado();
  const p = favoritarSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return erro(MSG.entrada, 400);
  try {
    const achou = await favoritar(p.data.legenda_id, p.data.favorita);
    if (!achou) return erro(MSG.naoEncontrada, 404);
    return NextResponse.json({ ok: true, favorita: p.data.favorita });
  } catch {
    return erro("Não foi possível salvar agora. Tente de novo em instantes.", 500);
  }
}

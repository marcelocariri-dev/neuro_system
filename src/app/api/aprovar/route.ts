import { erro, naoAutorizado, sessaoDaRequisicao } from "@/lib/api";
import { aprovarLegenda, obterLegenda } from "@/lib/db";
import { aprovarSchema, MSG } from "@/lib/schema";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await sessaoDaRequisicao(req))) return naoAutorizado();
  const p = aprovarSchema.safeParse(await req.json().catch(() => null));
  if (!p.success) return erro(MSG.entrada, 400);
  try {
    const l = await obterLegenda(p.data.legenda_id);
    if (!l) return erro(MSG.naoEncontrada, 404);
    await aprovarLegenda(l);
    return NextResponse.json({ ok: true });
  } catch {
    return erro("Não foi possível salvar agora. Tente de novo em instantes.", 500);
  }
}

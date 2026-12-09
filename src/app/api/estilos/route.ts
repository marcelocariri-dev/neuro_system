import { erro, naoAutorizado, sessaoDaRequisicao } from "@/lib/api";
import { listarEstilos } from "@/lib/db";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await sessaoDaRequisicao(req))) return naoAutorizado();
  try {
    const [pablo, bartolomeu] = await Promise.all([listarEstilos("pablo"), listarEstilos("bartolomeu")]);
    return NextResponse.json({ pablo, bartolomeu });
  } catch {
    return erro("Não foi possível carregar os estilos agora. Tente de novo em instantes.", 500);
  }
}

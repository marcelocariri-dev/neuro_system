import { erro, naoAutorizado, sessaoDaRequisicao } from "@/lib/api";
import { listarHistorico, paraResposta } from "@/lib/db";
import { validarNeuro } from "@/lib/validacao";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  if (!(await sessaoDaRequisicao(req))) return naoAutorizado();
  const u = new URL(req.url);
  const neuroParam = u.searchParams.get("neuro");
  let neuro;
  if (neuroParam) {
    const n = validarNeuro(neuroParam);
    if (!n.ok) return erro(n.erro, 400);
    neuro = n.valor;
  }
  const q = (u.searchParams.get("q") ?? "").trim().slice(0, 100);
  const favoritas = u.searchParams.get("favoritas") === "1";
  const pagina = Math.max(1, Math.min(1000, parseInt(u.searchParams.get("pagina") ?? "1", 10) || 1));
  try {
    const r = await listarHistorico({ neuro, q: q || undefined, favoritas, pagina });
    return NextResponse.json({ itens: r.itens.map(paraResposta), pagina: r.pagina, ha_mais: r.ha_mais });
  } catch {
    return erro("Não foi possível carregar o histórico agora. Tente de novo em instantes.", 500);
  }
}

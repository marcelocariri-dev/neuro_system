import { dentroDoLimite, erro, naoAutorizado, sessaoDaRequisicao } from "@/lib/api";
import { ErroIA } from "@/lib/anthropic";
import { inserirLegenda, marcarSubstituida, obterLegenda, paraResposta } from "@/lib/db";
import { executarGeracao } from "@/lib/geracao";
import { ErroImagem, processarImagem } from "@/lib/imagem";
import { ajustarSchema, MSG, type Neuro } from "@/lib/schema";
import { validarNeuro } from "@/lib/validacao";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const sid = await sessaoDaRequisicao(req);
  if (!sid) return naoAutorizado();

  let corpo: unknown;
  try {
    corpo = await req.json();
  } catch {
    return erro(MSG.entrada, 400);
  }
  const p = ajustarSchema.safeParse(corpo);
  if (!p.success) return erro(MSG.entrada, 400);
  const { legenda_id, ajuste, instrucao, imagens: brutas } = p.data;

  let destino: Neuro | undefined;
  if (ajuste === "trocar_neuro") {
    const n = validarNeuro(p.data.neuro);
    if (!n.ok) return erro(n.erro, 400);
    destino = n.valor;
  }
  if (ajuste === "editar" && !instrucao?.trim()) return erro("Diga o que deve mudar na legenda.", 400);

  let processadas: string[] = [];
  try {
    processadas = (
      await Promise.all((brutas ?? []).map((b) => processarImagem(Buffer.from(b, "base64"))))
    ).map((i) => i.base64);
  } catch (e) {
    if (e instanceof ErroImagem) return erro(MSG.arquivo, 400);
    return erro(MSG.ia, 500);
  }

  try {
    const atual = await obterLegenda(legenda_id);
    if (!atual) return erro(MSG.naoEncontrada, 404);
    if (destino && destino === atual.neuro) return erro(MSG.neuro, 400);
    if (!(await dentroDoLimite(sid))) return erro(MSG.limite, 429);

    const neuro = destino ?? atual.neuro;
    const resultado = await executarGeracao(
      {
        neuro,
        formato: atual.formato,
        tamanho: atual.tamanho ?? undefined,
        contexto: atual.contexto ?? undefined,
        ajuste: {
          tipo: ajuste,
          instrucao,
          legenda_atual: atual.texto,
          hashtags_anteriores: atual.hashtags,
        },
      },
      processadas,
      ajuste,
    );

    // "Hashtags novas" mantém o texto exatamente como estava.
    const texto = ajuste === "hashtags_novas" ? atual.texto : resultado.saida.legenda;
    const nova = await inserirLegenda({
      neuro,
      formato: atual.formato,
      tamanho: atual.tamanho,
      contexto: atual.contexto,
      imagem_hash: atual.imagem_hash,
      versao: atual.versao + 1,
      legenda_pai_id: atual.id,
      tipo_ajuste: ajuste,
      texto,
      hashtags: resultado.saida.hashtags,
      alertas: resultado.alertas,
      analise_resumo: resultado.saida.analise_resumo,
      detalhe_usado: resultado.saida.detalhe_usado,
    });
    if (ajuste === "trocar_neuro") await marcarSubstituida(atual.id);
    return NextResponse.json(paraResposta(nova));
  } catch (e) {
    if (!(e instanceof ErroIA)) console.error("ajustar_erro", (e as Error)?.message?.slice(0, 40));
    return erro(MSG.ia, e instanceof ErroIA ? 502 : 500);
  }
}

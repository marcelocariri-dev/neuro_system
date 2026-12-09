import { dentroDoLimite, erro, naoAutorizado, sessaoDaRequisicao } from "@/lib/api";
import { inserirLegenda, paraResposta, salvarImagens } from "@/lib/db";
import { executarGeracao } from "@/lib/geracao";
import { ErroImagem, hashConjunto, MAX_BYTES, MAX_IMAGENS, processarVarias } from "@/lib/imagem";
import { ErroIA } from "@/lib/anthropic";
import { MSG } from "@/lib/schema";
import { validarCamposGerar } from "@/lib/validacao";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 120;

export async function POST(req: Request) {
  const sid = await sessaoDaRequisicao(req);
  if (!sid) return naoAutorizado();

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return erro(MSG.entrada, 400);
  }

  const campos = validarCamposGerar({
    neuro: form.get("neuro"),
    formato: form.get("formato"),
    contexto: form.get("contexto"),
    tamanho: form.get("tamanho"),
  });
  if (!campos.ok) return erro(campos.erro, 400);
  const { neuro, formato, contexto, tamanho } = campos.valor;

  const arquivos = [...form.getAll("imagens"), ...form.getAll("imagens[]")].filter(
    (v): v is File => typeof v !== "string",
  );
  if (arquivos.length < 1 || arquivos.length > MAX_IMAGENS || arquivos.some((f) => f.size > MAX_BYTES)) {
    return erro(MSG.arquivo, 400);
  }

  let imagens;
  try {
    imagens = await processarVarias(await Promise.all(arquivos.map(async (f) => Buffer.from(await f.arrayBuffer()))));
  } catch (e) {
    if (e instanceof ErroImagem) return erro(MSG.arquivo, 400);
    return erro(MSG.ia, 500);
  }

  try {
    if (!(await dentroDoLimite(sid))) return erro(MSG.limite, 429);

    const { saida, alertas } = await executarGeracao(
      { neuro, formato, tamanho, contexto },
      imagens.map((i) => i.base64),
    );

    const linha = await inserirLegenda({
      neuro,
      formato,
      tamanho: tamanho ?? null,
      contexto: contexto || null,
      imagem_hash: hashConjunto(imagens),
      versao: 1,
      legenda_pai_id: null,
      tipo_ajuste: null,
      texto: saida.legenda,
      hashtags: saida.hashtags,
      alertas,
      analise_resumo: saida.analise_resumo,
      detalhe_usado: saida.detalhe_usado,
    });
    await salvarImagens(linha.id, imagens.map((i) => i.jpeg));
    return NextResponse.json(paraResposta(linha));
  } catch (e) {
    if (!(e instanceof ErroIA)) console.error("gerar_erro", (e as Error)?.message?.slice(0, 40));
    return erro(MSG.ia, e instanceof ErroIA ? 502 : 500);
  }
}

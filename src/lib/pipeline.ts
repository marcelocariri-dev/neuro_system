import { lintar, type ContextoLinter, type Problema } from "./linter";
import type { Alerta, Saida } from "./schema";

export type Reescrita = { legenda: string; problemas: Problema[] };
/** Chamada ao modelo, injetada para permitir teste com mock. */
export type ChamarModelo = (reescrita?: Reescrita) => Promise<Saida>;

export type ResultadoPipeline = {
  saida: Saida;
  alertas: Alerta[];
  reescritas: number;
};

export type OpcoesPipeline = {
  ctx: ContextoLinter;
  somenteHashtags?: boolean;
  /** Retorna false quando não há mais tempo para uma reescrita. */
  podeReescrever?: () => boolean;
  /** Hashtags candidatas para completar a lista se o modelo falhar na contagem. */
  candidatas?: string[];
};

function completarHashtags(hashtags: string[], candidatas: string[]): string[] {
  const unicas = [...new Set(hashtags)].slice(0, 5);
  for (const c of candidatas) {
    if (unicas.length >= 5) break;
    if (!unicas.includes(c)) unicas.push(c);
  }
  return unicas;
}

/**
 * Chama o modelo, roda o linter e, havendo problema bloqueante, pede UMA reescrita.
 * Se ainda falhar, entrega o texto com os problemas restantes como alertas.
 */
export async function gerarComRevisao(chamar: ChamarModelo, opcoes: OpcoesPipeline): Promise<ResultadoPipeline> {
  const lint = (s: Saida) =>
    lintar({ legenda: s.legenda, hashtags: s.hashtags, alertasModelo: s.alertas }, opcoes.ctx, {
      somenteHashtags: opcoes.somenteHashtags,
    });

  let saida = await chamar();
  let resultado = lint(saida);
  let reescritas = 0;

  if (resultado.bloqueantes.length > 0 && (opcoes.podeReescrever?.() ?? true)) {
    reescritas = 1;
    try {
      const nova = await chamar({ legenda: saida.legenda, problemas: resultado.bloqueantes });
      saida = nova;
      resultado = lint(nova);
    } catch {
      // Se a reescrita falhar, entrega a primeira versão com os problemas listados.
    }
  }

  const alertas: Alerta[] = [...saida.alertas];
  for (const p of resultado.bloqueantes) alertas.push({ tipo: "outro", mensagem: p.mensagem });
  for (const p of resultado.avisos) {
    if (!p.codigo.startsWith("modelo_")) alertas.push({ tipo: "outro", mensagem: p.mensagem });
  }

  if (saida.hashtags.length !== 5) {
    saida = { ...saida, hashtags: completarHashtags(saida.hashtags, opcoes.candidatas ?? []) };
    alertas.push({ tipo: "outro", mensagem: "As hashtags foram completadas automaticamente a partir da lista curada." });
  }

  return { saida, alertas, reescritas };
}

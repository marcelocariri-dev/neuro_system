import { contarPalavras, LIMITE_GANCHO, ganchoOk } from "./metricas";
import type { Alerta, Ajuste, Formato, Neuro, Tamanho } from "./schema";

export type Problema = { codigo: string; mensagem: string };

export type ContextoLinter = {
  neuro: Neuro;
  formato: Formato;
  tamanho?: Tamanho;
  contexto?: string;
  ajuste?: Ajuste;
};

export type EntradaLinter = {
  legenda: string;
  hashtags: string[];
  alertasModelo?: Alerta[];
};

export type ResultadoLinter = { bloqueantes: Problema[]; avisos: Problema[] };

export const FRASES_PROIBIDAS: RegExp[] = [
  /em um mundo (onde|em que)/i,
  /no cen[aá]rio atual/i,
  /voc[eê] j[aá] parou para pensar/i,
  /hoje quero (falar|compartilhar)/i,
  /n[aã]o [eé] (apenas|s[oó]) .{3,80}, (mas )?[eé]/i,
  /jornada transformadora/i,
  /excel[eê]ncia incompar[aá]vel/i,
  /aqui est[aá] (a|sua) legenda/i,
  /espero que (goste|ajude)/i,
  /resultados? garantid[oa]s?/i,
  /cura (garantida|definitiva)/i,
  /(melhor (m[eé]dico|neurocirurgi[aã]o)|os melhores resultados)/i,
];

export const PALAVRAS_ENCHIMENTO = ["fundamental", "essencial", "incrível", "inspirador", "jornada", "transformar vidas"];

const PADRAO_HASHTAG = /^#[a-z0-9_]+$/;

/** Texto que pertence à voz do outro neuro. */
const VOZ_ESTRANHA: Record<Neuro, { regex: RegExp; rotulo: string }[]> = {
  pablo: [
    { regex: /nossa miss[aã]o/i, rotulo: "nossa missão" },
    { regex: /seguimos com o compromisso/i, rotulo: "seguimos com o compromisso" },
    { regex: /moldando destinos/i, rotulo: "moldando destinos" },
  ],
  bartolomeu: [{ regex: /(?<!\p{L})voc[eê](?!\p{L})[^.!?\n]*\?/iu, rotulo: "pergunta direta com “você”" }],
};

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Faixa de palavras pedida: [mínimo, máximo]. */
export function faixaPalavras(c: Pick<ContextoLinter, "neuro" | "formato" | "tamanho">): [number, number] {
  if (c.tamanho === "curto") return [0, 40];
  if (c.tamanho === "medio") return [40, 90];
  if (c.tamanho === "longo") return [90, 160];
  if (c.formato === "video") return [60, 130];
  // Foto: 40 a 90; o educativo do Pablo vai até 150 (o linter não sabe o tipo, então libera o teto).
  return [40, c.neuro === "pablo" ? 150 : 90];
}

const AJUSTES_QUE_MUDAM_TAMANHO: Ajuste[] = ["aumentar", "diminuir", "editar"];

export function contarEmojis(texto: string): number {
  return (texto.match(/\p{Extended_Pictographic}/gu) ?? []).length;
}

function numerosDe(texto: string): string[] {
  return texto.match(/\d+(?:[.,:h]\d+)?/g) ?? [];
}

export function lintar(entrada: EntradaLinter, ctx: ContextoLinter, opcoes: { somenteHashtags?: boolean } = {}): ResultadoLinter {
  const bloqueantes: Problema[] = [];
  const avisos: Problema[] = [];
  const { legenda, hashtags } = entrada;
  const bloq = (codigo: string, mensagem: string) => bloqueantes.push({ codigo, mensagem });

  // Hashtags
  if (hashtags.length !== 5) {
    bloq("hashtags_quantidade", `Devolva exatamente 5 hashtags (vieram ${hashtags.length}).`);
  }
  const fora = hashtags.filter((h) => !PADRAO_HASHTAG.test(h));
  if (fora.length) {
    bloq("hashtags_padrao", `Hashtags fora do padrão (minúsculas, sem acento, sem espaço): ${fora.join(" ")}.`);
  }

  if (!opcoes.somenteHashtags) {
    // Frases proibidas
    for (const re of FRASES_PROIBIDAS) {
      const m = legenda.match(re);
      if (m) bloq("frase_proibida", `Frase proibida: “${m[0]}”. Reescreva sem ela.`);
    }

    const emojis = contarEmojis(legenda);
    if (emojis > 3) bloq("emojis", `Emojis demais (${emojis}). Use no máximo 3.`);

    const travessoes = (legenda.match(/[—–]/g) ?? []).length;
    if (travessoes > 1) bloq("travessoes", `Travessões demais (${travessoes}). Use no máximo 1.`);

    for (const par of legenda.split(/\n\s*\n/)) {
      const n = contarPalavras(par);
      if (n > 90) bloq("paragrafo_longo", `Parágrafo com ${n} palavras (escrita em bloco). Quebre em parágrafos curtos.`);
    }

    const minusculo = legenda.toLowerCase();
    const encontradas = PALAVRAS_ENCHIMENTO.filter((p) => minusculo.includes(p));
    if (encontradas.length > 1) {
      bloq("enchimento", `Palavras de enchimento demais: ${encontradas.join(", ")}. Use no máximo uma.`);
    }

    if (!(ctx.ajuste && AJUSTES_QUE_MUDAM_TAMANHO.includes(ctx.ajuste))) {
      const [min, max] = faixaPalavras(ctx);
      const n = contarPalavras(legenda);
      const piso = Math.floor(min * 0.85);
      const teto = Math.ceil(max * 1.15);
      if (n < piso || n > teto) {
        bloq("tamanho", `Texto com ${n} palavras; o pedido é de ${min} a ${max} palavras.`);
      }
    }

    if (legenda.length > 2200) bloq("limite_2200", `Legenda com ${legenda.length} caracteres. O limite é 2.200.`);

    for (const v of VOZ_ESTRANHA[ctx.neuro]) {
      if (v.regex.test(legenda)) {
        bloq("voz_do_outro_neuro", `Trecho que pertence à voz do outro neuro: ${v.rotulo}. Mantenha só a voz pedida.`);
      }
    }

    // Avisos
    if (!ganchoOk(legenda)) {
      avisos.push({
        codigo: "gancho",
        mensagem: `Os primeiros ${LIMITE_GANCHO} caracteres terminam no meio de uma frase. A rede corta o texto ali.`,
      });
    }

    const noContexto = new Set(numerosDe(ctx.contexto ?? ""));
    const soltos = [...new Set(numerosDe(legenda))].filter((n) => !noContexto.has(n));
    if (soltos.length) {
      avisos.push({
        codigo: "numero_fora_do_contexto",
        mensagem: `Número ou horário que não aparece no contexto informado: ${soltos.join(", ")}. Confira antes de publicar.`,
      });
    }

    const freq = new Map<string, number>();
    for (const w of semAcento(legenda.toLowerCase()).match(/[a-z]{6,}/g) ?? []) freq.set(w, (freq.get(w) ?? 0) + 1);
    const repetidas = [...freq].filter(([, n]) => n > 3).map(([w]) => w);
    if (repetidas.length) {
      avisos.push({ codigo: "repeticao", mensagem: `Palavras repetidas mais de 3 vezes: ${repetidas.join(", ")}.` });
    }
  }

  for (const a of entrada.alertasModelo ?? []) {
    avisos.push({ codigo: `modelo_${a.tipo}`, mensagem: a.mensagem });
  }

  return { bloqueantes, avisos };
}

import { describe, expect, it, vi } from "vitest";
import { lintar, type ContextoLinter } from "@/lib/linter";
import { gerarComRevisao } from "@/lib/pipeline";
import type { Saida } from "@/lib/schema";

const TAGS = ["#neurocirurgia", "#coluna", "#saude", "#cuidado", "#prevencao"];
const ctx: ContextoLinter = { neuro: "pablo", formato: "foto", contexto: "" };

/** Gera um texto limpo com n palavras, em frases curtas. */
function texto(n: number): string {
  const frases: string[] = [];
  let falta = n;
  let i = 0;
  while (falta > 0) {
    const k = Math.min(8, falta);
    frases.push(
      Array.from({ length: k }, (_, j) => ["a", "b", "c", "d", "e", "f", "g", "h"][j] + "x".repeat((i + j) % 3)).join(" ") + ".",
    );
    falta -= k;
    i++;
  }
  return frases.join(" ");
}
const limpa = "A sala estava quieta antes da consulta. Cada gesto da equipe mostrava cuidado com quem chegava. Foi uma manhã de conversa calma, sem pressa, com tempo para ouvir. Se algo incomoda você, procure uma avaliação.";

const codigos = (legenda: string, c: ContextoLinter = ctx, hashtags = TAGS) =>
  lintar({ legenda, hashtags }, c).bloqueantes.map((p) => p.codigo);

describe("linter: regras bloqueantes", () => {
  it("texto limpo não tem problema bloqueante", () => {
    expect(codigos(limpa)).toEqual([]);
  });

  it.each([
    "Em um mundo onde tudo corre, a escuta importa.",
    "No cenário atual, a medicina mudou.",
    "Você já parou para pensar na sua coluna?",
    "Hoje quero falar sobre dor.",
    "Isso não é apenas uma consulta, é cuidado.",
    "Isso não é só uma consulta, mas é cuidado.",
    "Uma jornada transformadora.",
    "Uma excelência incomparável.",
    "Aqui está a legenda pedida.",
    "Espero que goste.",
    "Resultados garantidos para todos.",
    "Oferecemos cura definitiva.",
    "Somos o melhor neurocirurgião da cidade.",
    "Buscamos os melhores resultados.",
  ])("frase proibida: %s", (frase) => {
    expect(codigos(`${limpa} ${frase}`.replace(/\s+/g, " "))).toContain("frase_proibida");
  });

  it("mais de 3 emojis", () => {
    expect(codigos(`${limpa} 🧠 💙 ✨ ⚡`)).toContain("emojis");
    expect(codigos(`${limpa} 🧠 💙 ✨`)).not.toContain("emojis");
  });

  it("mais de 1 travessão (— ou –)", () => {
    expect(codigos(`${limpa} Um — dois — três.`)).toContain("travessoes");
    expect(codigos(`${limpa} Um – dois — três.`)).toContain("travessoes");
    expect(codigos(`${limpa} Um — dois.`)).not.toContain("travessoes");
  });

  it("parágrafo com mais de 90 palavras", () => {
    const c: ContextoLinter = { ...ctx, formato: "video" };
    expect(codigos(texto(95), c)).toContain("paragrafo_longo");
    expect(codigos(texto(90), c)).not.toContain("paragrafo_longo");
  });

  it("mais de 1 palavra de enchimento", () => {
    expect(codigos(`${limpa} Algo fundamental e essencial.`)).toContain("enchimento");
    expect(codigos(`${limpa} Algo fundamental.`)).not.toContain("enchimento");
  });

  it("palavras fora da faixa pedida (margem de 15%)", () => {
    expect(codigos(texto(20))).toContain("tamanho");
    expect(codigos(texto(36))).not.toContain("tamanho"); // 40 * 0,85 = 34
    expect(codigos(texto(250))).toContain("tamanho");
    const bart: ContextoLinter = { neuro: "bartolomeu", formato: "foto" };
    expect(codigos(texto(103), bart)).not.toContain("tamanho"); // 90 * 1,15 = 103,5
    expect(codigos(texto(110), bart)).toContain("tamanho");
    expect(codigos(texto(50), { ...bart, tamanho: "curto" })).toContain("tamanho");
    expect(codigos(texto(30), { ...bart, tamanho: "longo" })).toContain("tamanho");
    // diminuir/aumentar mudam o tamanho de propósito
    expect(codigos(texto(20), { ...ctx, ajuste: "diminuir" })).not.toContain("tamanho");
  });

  it("hashtags diferentes de 5 ou fora do padrão", () => {
    expect(codigos(limpa, ctx, TAGS.slice(0, 4))).toContain("hashtags_quantidade");
    expect(codigos(limpa, ctx, [...TAGS.slice(0, 4), "#Coração"])).toContain("hashtags_padrao");
    expect(codigos(limpa, ctx, [...TAGS.slice(0, 4), "sem-jogo"])).toContain("hashtags_padrao");
  });

  it("legenda com mais de 2.200 caracteres", () => {
    expect(codigos(texto(700).padEnd(2300, " x"))).toContain("limite_2200");
  });

  it("texto do outro neuro", () => {
    expect(codigos(`${limpa} Esta é a nossa missão.`)).toContain("voz_do_outro_neuro");
    const bart: ContextoLinter = { neuro: "bartolomeu", formato: "foto" };
    expect(codigos(`${limpa} Você sente dor nas costas?`, bart)).toContain("voz_do_outro_neuro");
    expect(codigos(`${limpa} Esta é a nossa missão.`, bart)).not.toContain("voz_do_outro_neuro");
  });
});

describe("linter: avisos", () => {
  const avisos = (legenda: string, c: ContextoLinter = ctx) => lintar({ legenda, hashtags: TAGS }, c).avisos.map((p) => p.codigo);

  it("gancho: primeiros 125 caracteres terminam no meio de uma frase", () => {
    const longa = "palavra ".repeat(30).trim() + ".";
    expect(avisos(longa)).toContain("gancho");
    expect(avisos(limpa)).not.toContain("gancho");
  });

  it("número ou horário que não aparece no contexto", () => {
    expect(avisos(`${limpa} Começou às 8h.`)).toContain("numero_fora_do_contexto");
    expect(avisos(`${limpa} Começou às 8h.`, { ...ctx, contexto: "Dia começou às 8h" })).not.toContain("numero_fora_do_contexto");
  });

  it("palavra de 6+ letras repetida mais de 3 vezes", () => {
    expect(avisos(`${limpa} paciente paciente paciente paciente`)).toContain("repeticao");
    expect(avisos(`${limpa} paciente paciente paciente`)).not.toContain("repeticao");
  });

  it("alertas do modelo aparecem como avisos", () => {
    const r = lintar(
      { legenda: limpa, hashtags: TAGS, alertasModelo: [{ tipo: "autorizacao_imagem", mensagem: "Há pessoas na imagem." }] },
      ctx,
    );
    expect(r.avisos.map((p) => p.codigo)).toContain("modelo_autorizacao_imagem");
    expect(r.bloqueantes).toEqual([]);
  });
});

describe("casos de aceite 5 e 6 (seção 11)", () => {
  it("caso 6: 4 emojis, 2 travessões e parágrafo de 100 palavras listam três problemas bloqueantes", () => {
    const paragrafo = texto(100);
    const legenda = `${paragrafo}\n\nFim 🧠 💙 ✨ ⚡ um — dois — três.`;
    const r = lintar({ legenda, hashtags: TAGS }, { neuro: "pablo", formato: "video" });
    expect(r.bloqueantes.map((p) => p.codigo).sort()).toEqual(["emojis", "paragrafo_longo", "travessoes"]);
  });

  const saida = (legenda: string): Saida => ({ analise_resumo: "x", detalhe_usado: "y", legenda, hashtags: TAGS, alertas: [] });

  it("caso 5: “não é apenas A, é B” dispara a regra e a reescrita é chamada exatamente 1 vez", async () => {
    const ruim = `${limpa} Isso não é apenas uma consulta, é cuidado.`;
    const chamar = vi.fn(async (reescrita?: { legenda: string }) => (reescrita ? saida(limpa) : saida(ruim)));
    const r = await gerarComRevisao(chamar, { ctx });
    expect(chamar).toHaveBeenCalledTimes(2);
    expect(chamar.mock.calls[1][0]?.legenda).toBe(ruim);
    expect(r.reescritas).toBe(1);
    expect(r.saida.legenda).toBe(limpa);
  });

  it("não reescreve quando não há problema bloqueante", async () => {
    const chamar = vi.fn(async () => saida(limpa));
    const r = await gerarComRevisao(chamar, { ctx });
    expect(chamar).toHaveBeenCalledTimes(1);
    expect(r.reescritas).toBe(0);
  });

  it("no máximo 1 reescrita: se ainda falhar, entrega com os problemas como alertas", async () => {
    const ruim = `${limpa} Isso não é apenas uma consulta, é cuidado.`;
    const chamar = vi.fn(async () => saida(ruim));
    const r = await gerarComRevisao(chamar, { ctx });
    expect(chamar).toHaveBeenCalledTimes(2);
    expect(r.alertas.some((a) => /Frase proibida/.test(a.mensagem))).toBe(true);
  });
});

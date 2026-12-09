import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { montarPrompt, type Conteudo, type EstiloAprovado, type Exemplo } from "@/lib/montarPrompt";

const ler = (rel: string) => readFileSync(path.join(process.cwd(), rel), "utf8");
const exPablo = JSON.parse(ler("examples/pablo.json")) as Exemplo[];
const exBart = JSON.parse(ler("examples/bartolomeu.json")) as Exemplo[];

const estilos: EstiloAprovado[] = [
  { neuro: "pablo", formato: "foto", texto: "ESTILO-PABLO-1 antigo", criado_em: "2026-01-01T10:00:00Z" },
  { neuro: "pablo", formato: "foto", texto: "ESTILO-PABLO-2", criado_em: "2026-01-02T10:00:00Z" },
  { neuro: "pablo", formato: "foto", texto: "ESTILO-PABLO-3", criado_em: "2026-01-03T10:00:00Z" },
  { neuro: "pablo", formato: "foto", texto: "ESTILO-PABLO-4", criado_em: "2026-01-04T10:00:00Z" },
  { neuro: "pablo", formato: "video", texto: "ESTILO-PABLO-VIDEO", criado_em: "2026-01-05T10:00:00Z" },
  { neuro: "bartolomeu", formato: "foto", texto: "ESTILO-BART-1", criado_em: "2026-01-06T10:00:00Z" },
  { neuro: "bartolomeu", formato: "video", texto: "ESTILO-BART-2", criado_em: "2026-01-07T10:00:00Z" },
];

// O conteúdo entregue à função contém os materiais dos DOIS neuros, de propósito.
const conteudo: Conteudo = {
  base: ler("prompts/base.md"),
  ajustes: ler("prompts/ajustes.md"),
  perfis: { pablo: ler("prompts/pablo.md"), bartolomeu: ler("prompts/bartolomeu.md") },
  exemplos: { pablo: exPablo, bartolomeu: exBart },
  estilos,
  hashtags: JSON.parse(ler("data/hashtags.json")),
};

const marcasPablo = [conteudo.perfis.pablo.split("\n")[0], ...exPablo.map((e) => e.texto), "ESTILO-PABLO"];
const marcasBart = [conteudo.perfis.bartolomeu.split("\n")[0], ...exBart.map((e) => e.texto), "ESTILO-BART"];

describe("montarPrompt: um neuro por vez (caso 8)", () => {
  it("Pablo: perfil, exemplos e estilos do Pablo; nada do Bartolomeu", () => {
    const { system } = montarPrompt({ neuro: "pablo", formato: "foto" }, conteudo);
    for (const m of marcasPablo.slice(0, 1 + exPablo.length)) expect(system).toContain(m);
    for (const m of marcasBart) expect(system).not.toContain(m);
    expect(system).toContain(conteudo.base.trim());
  });

  it("Bartolomeu: perfil, exemplos e estilos do Bartolomeu; nada do Pablo", () => {
    const { system } = montarPrompt({ neuro: "bartolomeu", formato: "video" }, conteudo);
    for (const m of marcasBart.slice(0, 1 + exBart.length)) expect(system).toContain(m);
    for (const m of marcasPablo) expect(system).not.toContain(m);
  });

  it("usa só os 3 estilos aprovados mais recentes do mesmo neuro e formato", () => {
    const { system } = montarPrompt({ neuro: "pablo", formato: "foto" }, conteudo);
    expect(system).toContain("ESTILO-PABLO-4");
    expect(system).toContain("ESTILO-PABLO-3");
    expect(system).toContain("ESTILO-PABLO-2");
    expect(system).not.toContain("ESTILO-PABLO-1");
    expect(system).not.toContain("ESTILO-PABLO-VIDEO");
    expect(system).not.toContain("ESTILO-BART");
  });

  it("trocar_neuro: o system carrega só o neuro de destino; a legenda anterior entra como conteúdo a reescrever", () => {
    const anterior = exBart[0].texto;
    const { system, userText } = montarPrompt(
      {
        neuro: "pablo",
        formato: "foto",
        ajuste: { tipo: "trocar_neuro", legenda_atual: anterior, hashtags_anteriores: ["#coluna"] },
      },
      conteudo,
    );
    for (const m of marcasBart) expect(system).not.toContain(m);
    expect(system).toContain("# Perfil: Dr. Pablo");
    expect(userText).toContain(anterior);
    expect(userText).toContain("neuro: pablo");
    expect(userText).toContain("trocar_neuro");
    expect(userText).not.toMatch(/bartolomeu/i);
  });

  it("a mensagem do usuário traz neuro, formato, tamanho, contexto e todas as hashtags candidatas", () => {
    const { userText } = montarPrompt(
      { neuro: "bartolomeu", formato: "video", tamanho: "curto", contexto: "Plantão de sábado" },
      conteudo,
    );
    expect(userText).toContain("neuro: bartolomeu");
    expect(userText).toContain("formato: video");
    expect(userText).toContain("tamanho: curto");
    expect(userText).toContain("Plantão de sábado");
    for (const lista of Object.values(conteudo.hashtags.temas)) for (const h of lista) expect(userText).toContain(h);
  });

  it("é uma função pura: não altera o conteúdo recebido", () => {
    const antes = JSON.stringify(conteudo);
    montarPrompt({ neuro: "pablo", formato: "foto" }, conteudo);
    expect(JSON.stringify(conteudo)).toBe(antes);
  });

  it("limita a 6 exemplos e prefere o mesmo formato", () => {
    const muitos: Exemplo[] = Array.from({ length: 9 }, (_, i) => ({
      id: `X${i}`,
      formato: i < 7 ? "video" : "foto",
      tipo: "t",
      texto: `EXEMPLO-LONGO-${i}`,
    }));
    const { system } = montarPrompt({ neuro: "pablo", formato: "foto" }, { ...conteudo, exemplos: { ...conteudo.exemplos, pablo: muitos } });
    expect((system.match(/EXEMPLO-LONGO-/g) ?? []).length).toBe(6);
    expect(system).toContain("EXEMPLO-LONGO-7");
    expect(system).toContain("EXEMPLO-LONGO-8");
  });
});

import { readFile } from "node:fs/promises";
import path from "node:path";
import type { Conteudo, DadosHashtags, EstiloAprovado, Exemplo } from "./montarPrompt";
import { NEUROS, type Neuro } from "./schema";

let cache: Omit<Conteudo, "estilos"> | null = null;

async function ler(rel: string): Promise<string> {
  return readFile(path.join(process.cwd(), rel), "utf8");
}

/** Lê prompts, exemplos e hashtags do disco (uma vez por instância). */
export async function carregarArquivos(): Promise<Omit<Conteudo, "estilos">> {
  if (cache) return cache;
  const [base, ajustes, pablo, bartolomeu, exPablo, exBartolomeu, hashtags] = await Promise.all([
    ler("prompts/base.md"),
    ler("prompts/ajustes.md"),
    ler("prompts/pablo.md"),
    ler("prompts/bartolomeu.md"),
    ler("examples/pablo.json"),
    ler("examples/bartolomeu.json"),
    ler("data/hashtags.json"),
  ]);
  cache = {
    base,
    ajustes,
    perfis: { pablo, bartolomeu },
    exemplos: {
      pablo: JSON.parse(exPablo) as Exemplo[],
      bartolomeu: JSON.parse(exBartolomeu) as Exemplo[],
    },
    hashtags: JSON.parse(hashtags) as DadosHashtags,
  };
  return cache;
}

/** Monta o Conteudo para um neuro: só os estilos aprovados desse neuro são carregados do banco. */
export async function carregarConteudo(neuro: Neuro, estilos: EstiloAprovado[]): Promise<Conteudo> {
  const arquivos = await carregarArquivos();
  return { ...arquivos, estilos: estilos.filter((e) => (NEUROS as readonly string[]).includes(e.neuro) && e.neuro === neuro) };
}

import { z } from "zod";

export const NEUROS = ["pablo", "bartolomeu"] as const;
export type Neuro = (typeof NEUROS)[number];
export const FORMATOS = ["foto", "video"] as const;
export type Formato = (typeof FORMATOS)[number];
export const TAMANHOS = ["curto", "medio", "longo"] as const;
export type Tamanho = (typeof TAMANHOS)[number];
export const AJUSTES = [
  "novo",
  "aumentar",
  "diminuir",
  "editar",
  "humanizar",
  "trocar_neuro",
  "mais_formal",
  "mais_proximo",
  "hashtags_novas",
] as const;
export type Ajuste = (typeof AJUSTES)[number];

export const ALERTA_TIPOS = [
  "paciente_identificavel",
  "autorizacao_imagem",
  "promessa_resultado",
  "autopromocao",
  "dado_inventado",
  "outro",
] as const;
export type AlertaTipo = (typeof ALERTA_TIPOS)[number];

export { MSG } from "./textos";

export const alertaSchema = z.object({
  tipo: z.enum(ALERTA_TIPOS),
  mensagem: z.string(),
});
export type Alerta = z.infer<typeof alertaSchema>;

/** Normaliza uma hashtag: minúscula, sem acento, com # e só [a-z0-9_]. */
export function normalizarHashtag(h: string): string {
  const base = h
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/^#+/, "")
    .replace(/[^a-z0-9_]/g, "");
  return base ? `#${base}` : "";
}

/** Saída da ferramenta entregar_legenda. A contagem de hashtags é conferida pelo linter. */
export const saidaSchema = z.object({
  analise_resumo: z.string(),
  detalhe_usado: z.string(),
  legenda: z.string().trim().min(1),
  hashtags: z.array(z.string()).transform((l) => l.map(normalizarHashtag).filter(Boolean)),
  alertas: z.array(alertaSchema),
});
export type Saida = z.infer<typeof saidaSchema>;

export const ajustarSchema = z
  .object({
    legenda_id: z.number().int().positive(),
    ajuste: z.enum(AJUSTES),
    instrucao: z.string().max(600).optional(),
    neuro: z.unknown().optional(),
    imagens: z.array(z.string().max(4_000_000)).max(4).optional(),
  })
  .strict();

export const aprovarSchema = z.object({ legenda_id: z.number().int().positive() });
export const favoritarSchema = z.object({
  legenda_id: z.number().int().positive(),
  favorita: z.boolean(),
});
export const loginSchema = z.object({ senha: z.string().min(1).max(200) });

export type Metricas = { caracteres: number; palavras: number; gancho_ok: boolean };

export type LegendaResposta = {
  id: number;
  versao: number;
  neuro: Neuro;
  formato: Formato;
  legenda: string;
  hashtags: string[];
  analise_resumo: string;
  detalhe_usado: string;
  alertas: Alerta[];
  metricas: Metricas;
  tipo_ajuste: string | null;
  legenda_pai_id: number | null;
  aprovada: boolean;
  favorita: boolean;
  substituida: boolean;
  criado_em?: string;
};

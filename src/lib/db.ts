import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { calcularMetricas } from "./metricas";
import type { EstiloAprovado } from "./montarPrompt";
import type { Alerta, Formato, LegendaResposta, Neuro, Tamanho } from "./schema";

let cliente: SupabaseClient | null = null;
/** Servidor apenas. Criado de forma preguiçosa para o build funcionar sem variáveis de ambiente. */
export function supabase(): SupabaseClient {
  if (!cliente) {
    const url = process.env.SUPABASE_URL;
    const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !chave) throw new Error("supabase_nao_configurado");
    cliente = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return cliente;
}

export type LinhaLegenda = {
  id: number;
  criado_em: string;
  neuro: Neuro;
  formato: Formato;
  tamanho: Tamanho | null;
  contexto: string | null;
  imagem_hash: string | null;
  versao: number;
  legenda_pai_id: number | null;
  tipo_ajuste: string | null;
  texto: string;
  hashtags: string[];
  alertas: Alerta[];
  analise_resumo: string;
  detalhe_usado: string;
  aprovada: boolean;
  favorita: boolean;
  substituida: boolean;
};

export type NovaLegenda = Omit<LinhaLegenda, "id" | "criado_em" | "aprovada" | "favorita" | "substituida">;

function falha(op: string, erro: { code?: string } | null): never {
  // Só o código do erro, nunca conteúdo.
  console.error("db_erro", op, erro?.code ?? "");
  throw new Error(`db_${op}`);
}

export function paraResposta(l: LinhaLegenda): LegendaResposta {
  return {
    id: l.id,
    versao: l.versao,
    neuro: l.neuro,
    formato: l.formato,
    legenda: l.texto,
    hashtags: l.hashtags,
    analise_resumo: l.analise_resumo,
    detalhe_usado: l.detalhe_usado,
    alertas: l.alertas,
    metricas: calcularMetricas(l.texto),
    tipo_ajuste: l.tipo_ajuste,
    legenda_pai_id: l.legenda_pai_id,
    aprovada: l.aprovada,
    favorita: l.favorita,
    substituida: l.substituida,
    criado_em: l.criado_em,
  };
}

export async function inserirLegenda(nova: NovaLegenda): Promise<LinhaLegenda> {
  const { data, error } = await supabase().from("legendas").insert(nova).select("*").single();
  if (error) falha("inserir_legenda", error);
  return data as LinhaLegenda;
}

export async function obterLegenda(id: number): Promise<LinhaLegenda | null> {
  const { data, error } = await supabase().from("legendas").select("*").eq("id", id).maybeSingle();
  if (error) falha("obter_legenda", error);
  return (data as LinhaLegenda) ?? null;
}

export async function marcarSubstituida(id: number): Promise<void> {
  const { error } = await supabase().from("legendas").update({ substituida: true }).eq("id", id);
  if (error) falha("substituir", error);
}

export async function favoritar(id: number, favorita: boolean): Promise<boolean> {
  const { data, error } = await supabase().from("legendas").update({ favorita }).eq("id", id).select("id");
  if (error) falha("favoritar", error);
  return (data?.length ?? 0) > 0;
}

/** Grava o texto em estilos_aprovados e marca a legenda como aprovada (uma vez só). */
export async function aprovarLegenda(l: LinhaLegenda): Promise<void> {
  if (l.aprovada) return;
  const { error: e1 } = await supabase().from("estilos_aprovados").insert({
    neuro: l.neuro,
    formato: l.formato,
    texto: l.texto,
  });
  if (e1) falha("aprovar_estilo", e1);
  const { error: e2 } = await supabase().from("legendas").update({ aprovada: true }).eq("id", l.id);
  if (e2) falha("aprovar_marcar", e2);
}

/** Os 3 estilos aprovados mais recentes SÓ do neuro e formato pedidos. */
export async function estilosRecentes(neuro: Neuro, formato: Formato, limite = 3): Promise<EstiloAprovado[]> {
  const { data, error } = await supabase()
    .from("estilos_aprovados")
    .select("neuro, formato, texto, criado_em")
    .eq("neuro", neuro)
    .eq("formato", formato)
    .order("criado_em", { ascending: false })
    .limit(limite);
  if (error) falha("estilos", error);
  return (data ?? []) as EstiloAprovado[];
}

export async function listarEstilos(neuro: Neuro, limite = 50) {
  const { data, error } = await supabase()
    .from("estilos_aprovados")
    .select("id, neuro, formato, texto, criado_em")
    .eq("neuro", neuro)
    .order("criado_em", { ascending: false })
    .limit(limite);
  if (error) falha("listar_estilos", error);
  return data ?? [];
}

export const POR_PAGINA = 20;

function escaparLike(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

export async function listarHistorico(f: {
  neuro?: Neuro;
  q?: string;
  favoritas?: boolean;
  pagina: number;
}): Promise<{ itens: LinhaLegenda[]; pagina: number; ha_mais: boolean }> {
  let consulta = supabase().from("legendas").select("*").order("criado_em", { ascending: false });
  if (f.neuro) consulta = consulta.eq("neuro", f.neuro);
  if (f.favoritas) consulta = consulta.eq("favorita", true);
  if (f.q) consulta = consulta.ilike("texto", `%${escaparLike(f.q)}%`);
  const de = (f.pagina - 1) * POR_PAGINA;
  const { data, error } = await consulta.range(de, de + POR_PAGINA); // um a mais para saber se há próxima página
  if (error) falha("historico", error);
  const linhas = (data ?? []) as LinhaLegenda[];
  return { itens: linhas.slice(0, POR_PAGINA), pagina: f.pagina, ha_mais: linhas.length > POR_PAGINA };
}

export async function salvarImagens(legendaId: number, jpegs: Buffer[]): Promise<void> {
  if (process.env.IMAGENS_SALVAS !== "true") return;
  try {
    for (let i = 0; i < jpegs.length; i++) {
      await supabase().storage.from("imagens").upload(`${legendaId}/${i + 1}.jpg`, jpegs[i], {
        contentType: "image/jpeg",
        upsert: true,
      });
    }
  } catch {
    console.error("storage_erro");
  }
}

/** Limite por sessão e por minuto (tabela requisicoes). Retorna false se estourou. */
export async function registrarRequisicao(sessaoId: string, limite: number): Promise<boolean> {
  const db = supabase();
  const desde = new Date(Date.now() - 60_000).toISOString();
  const { count, error } = await db
    .from("requisicoes")
    .select("id", { count: "exact", head: true })
    .eq("sessao_id", sessaoId)
    .gte("criado_em", desde);
  if (error) falha("rate_contar", error);
  if ((count ?? 0) >= limite) return false;
  const { error: e2 } = await db.from("requisicoes").insert({ sessao_id: sessaoId });
  if (e2) falha("rate_inserir", e2);
  if (Math.random() < 0.05) {
    // Limpeza ocasional de registros antigos.
    await db.from("requisicoes").delete().lt("criado_em", new Date(Date.now() - 3_600_000).toISOString());
  }
  return true;
}

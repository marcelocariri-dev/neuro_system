"use client";

import { useEffect, useState } from "react";
import { aprovar, copiar, favoritarApi } from "@/lib/cliente";
import type { Ajuste, LegendaResposta } from "@/lib/schema";
import { FORMATO_ROTULO, NOMES_NEURO } from "@/lib/textos";
import { Ajustes } from "./Ajustes";
import { Alertas } from "./Alertas";
import { MensagemErro } from "./MensagemErro";

const BOTAO =
  "rounded-lg border border-borda bg-fundo px-4 text-sm font-medium text-sec hover:bg-cartao";

export function Resultado({
  versoes,
  ativa,
  onAtiva,
  ocupado,
  onAjustar,
  onAtualizar,
}: {
  versoes: LegendaResposta[];
  ativa: number;
  onAtiva: (i: number) => void;
  ocupado: boolean;
  onAjustar: (a: Ajuste, instrucao: string) => void;
  onAtualizar: (id: number, parcial: Partial<LegendaResposta>) => void;
}) {
  const v = versoes[ativa];
  const [confirmados, setConfirmados] = useState<Record<number, boolean>>({});
  const [copiado, setCopiado] = useState<"" | "legenda" | "hashtags">("");
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState("");

  useEstadoTransitorio(copiado, setCopiado);

  if (!v) return null;
  const exigeAutorizacao = v.alertas.some((a) => a.tipo === "autorizacao_imagem");
  const bloqueado = exigeAutorizacao && !confirmados[v.id];

  async function copiarTexto(qual: "legenda" | "hashtags") {
    const ok = await copiar(qual === "legenda" ? v.legenda : v.hashtags.join(" "));
    if (ok) setCopiado(qual);
  }

  async function marcarBom() {
    setErro(null);
    try {
      await aprovar(v.id);
      onAtualizar(v.id, { aprovada: true });
      setAviso("Esse texto agora é referência de estilo.");
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  async function alternarFavorita() {
    setErro(null);
    try {
      await favoritarApi(v.id, !v.favorita);
      onAtualizar(v.id, { favorita: !v.favorita });
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  const m = v.metricas;

  return (
    <div className="space-y-5">
      <div role="tablist" aria-label="Versões" className="rolagem-x flex gap-1">
        {versoes.map((x, i) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={i === ativa}
            onClick={() => onAtiva(i)}
            className={`rounded-lg px-4 text-sm font-medium ${
              i === ativa ? "bg-forte text-forte-texto" : "border border-borda text-sec hover:bg-cartao"
            }`}
          >
            v{x.versao}
            {x.substituida && <span className="ml-1 text-xs">(substituída)</span>}
          </button>
        ))}
      </div>

      <article className="rounded-lg bg-cartao p-4 sm:p-6" role="tabpanel" aria-label={`Versão ${v.versao}`}>
        <p className="mb-3 inline-block rounded-full border border-borda bg-fundo px-3 py-1 text-sm font-medium">
          {NOMES_NEURO[v.neuro]} · {FORMATO_ROTULO[v.formato]}
        </p>
        <div className="legenda-texto" lang="pt-BR">
          {v.legenda}
        </div>
        <p className="mt-4 text-sm font-medium break-words" aria-label="Hashtags">
          {v.hashtags.join(" ")}
        </p>
        {v.detalhe_usado && (
          <p className="mt-3 text-sm text-apoio">
            <span className="font-medium">Detalhe usado:</span> {v.detalhe_usado}
          </p>
        )}
      </article>

      <p className="text-sm text-apoio" aria-label="Métricas">
        {m.caracteres} car. · {m.palavras} palavras ·{" "}
        {m.gancho_ok ? "Gancho ok nos primeiros 125 caracteres" : "A primeira frase passa de 125 caracteres"}
      </p>

      <Alertas alertas={v.alertas} />

      {exigeAutorizacao && (
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={!!confirmados[v.id]}
            onChange={(e) => setConfirmados({ ...confirmados, [v.id]: e.target.checked })}
            className="mt-0.5 shrink-0"
          />
          <span>Confirmo que tenho autorização de imagem das pessoas que aparecem.</span>
        </label>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={bloqueado}
          onClick={() => copiarTexto("legenda")}
          className="rounded-lg bg-forte px-5 font-medium text-forte-texto hover:bg-hover"
        >
          {copiado === "legenda" ? "Copiado" : "Copiar legenda"}
        </button>
        <button type="button" disabled={bloqueado} onClick={() => copiarTexto("hashtags")} className={BOTAO}>
          {copiado === "hashtags" ? "Copiado" : "Copiar hashtags"}
        </button>
        <span className="sr-only" role="status">
          {copiado ? "Copiado" : ""}
        </span>
      </div>
      {bloqueado && <p className="-mt-3 text-sm text-apoio">Marque a confirmação de autorização para copiar.</p>}

      <Ajustes ocupado={ocupado} onAjustar={onAjustar} />

      <div className="flex flex-wrap gap-2 border-t border-borda pt-4">
        <button type="button" onClick={marcarBom} disabled={v.aprovada} className={BOTAO}>
          {v.aprovada ? "Esse ficou bom ✓" : "Esse ficou bom"}
        </button>
        <button type="button" onClick={alternarFavorita} aria-pressed={v.favorita} className={BOTAO}>
          {v.favorita ? "Favoritada ★" : "Favoritar"}
        </button>
      </div>
      <p role="status" className="text-sm text-apoio">
        {aviso}
      </p>
      {erro && <MensagemErro>{erro}</MensagemErro>}
    </div>
  );
}

/** Zera um estado de confirmação ("Copiado") depois de 2 segundos. */
function useEstadoTransitorio<T>(valor: T, definir: (v: T) => void) {
  useEffect(() => {
    if (!valor) return;
    const t = setTimeout(() => definir("" as T), 2000);
    return () => clearTimeout(t);
  }, [valor, definir]);
}

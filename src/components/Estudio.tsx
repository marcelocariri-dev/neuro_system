"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ajustar, CHAVE_ABRIR, gerar, type ImagemLocal } from "@/lib/cliente";
import type { Ajuste, Formato, LegendaResposta, Neuro, Tamanho } from "@/lib/schema";
import { MSG } from "@/lib/textos";
import { MensagemErro } from "./MensagemErro";
import { Resultado } from "./Resultado";
import { SeletorFormato } from "./SeletorFormato";
import { SeletorNeuro } from "./SeletorNeuro";
import { TrilhaCircuito } from "./TrilhaCircuito";
import { UploadImagens } from "./UploadImagens";

export function Estudio() {
  const [imagens, setImagens] = useState<ImagemLocal[]>([]);
  const [neuro, setNeuro] = useState<Neuro | null>(null);
  const [formato, setFormato] = useState<Formato>("foto");
  const [tamanho, setTamanho] = useState<Tamanho | "">("");
  const [contexto, setContexto] = useState("");
  const [versoes, setVersoes] = useState<LegendaResposta[]>([]);
  const [ativa, setAtiva] = useState(0);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const resultadoRef = useRef<HTMLDivElement>(null);

  // Legenda aberta a partir do histórico (sem imagens: os ajustes funcionam só com o texto).
  useEffect(() => {
    const bruto = sessionStorage.getItem(CHAVE_ABRIR);
    if (!bruto) return;
    sessionStorage.removeItem(CHAVE_ABRIR);
    try {
      const item = JSON.parse(bruto) as LegendaResposta;
      setVersoes([item]);
      setAtiva(0);
      setNeuro(item.neuro);
      setFormato(item.formato);
    } catch {
      /* ignora */
    }
  }, []);

  const podeGerar = imagens.length > 0 && neuro !== null && !ocupado;

  const aoGerar = useCallback(async () => {
    if (!podeGerar || !neuro) return;
    setErro(null);
    setOcupado(true);
    setVersoes([]);
    // No celular o resultado fica abaixo do formulário: leva a trilha para a tela.
    if (window.innerWidth < 1024) resultadoRef.current?.scrollIntoView({ block: "start" });
    try {
      const r = await gerar({ imagens, neuro, formato, contexto, tamanho });
      setVersoes([r]);
      setAtiva(0);
    } catch (e) {
      setErro((e as Error).message || MSG.ia);
    } finally {
      setOcupado(false);
      resultadoRef.current?.focus();
    }
  }, [podeGerar, imagens, neuro, formato, contexto, tamanho]);

  // Ctrl/Cmd + Enter gera a legenda.
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        void aoGerar();
      }
    }
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [aoGerar]);

  async function aoAjustar(a: Ajuste, instrucao: string) {
    const atual = versoes[ativa];
    if (!atual) return;
    setErro(null);
    setOcupado(true);
    try {
      const r = await ajustar({
        legenda_id: atual.id,
        ajuste: a,
        instrucao: instrucao || undefined,
        neuro: a === "trocar_neuro" ? (atual.neuro === "pablo" ? "bartolomeu" : "pablo") : undefined,
        imagens: imagens.map((i) => i.base64Ajuste),
      });
      setVersoes((l) => {
        // Em "trocar_neuro", a versão anterior fica marcada como substituída.
        const base = a === "trocar_neuro" ? l.map((x) => (x.id === atual.id ? { ...x, substituida: true } : x)) : l;
        return [...base, r];
      });
      setAtiva(versoes.length);
    } catch (e) {
      setErro((e as Error).message || MSG.ia);
    } finally {
      setOcupado(false);
    }
  }

  function atualizar(id: number, parcial: Partial<LegendaResposta>) {
    setVersoes((l) => l.map((x) => (x.id === id ? { ...x, ...parcial } : x)));
  }

  return (
    <main className="mx-auto grid max-w-6xl gap-8 px-4 pb-28 pt-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:pb-10">
      <section aria-labelledby="titulo-entrada" className="space-y-5">
        <h1 id="titulo-entrada" className="text-xl font-semibold">
          Imagem
        </h1>
        <UploadImagens imagens={imagens} onChange={setImagens} desabilitado={ocupado} />
        {imagens.length === 0 && (
          <p role="status" className="text-sm text-apoio">
            Envie uma imagem para começar.
          </p>
        )}

        <SeletorNeuro valor={neuro} onChange={setNeuro} desabilitado={ocupado} />
        <SeletorFormato valor={formato} onChange={setFormato} desabilitado={ocupado} />

        <div>
          <label htmlFor="tamanho" className="block text-sm font-medium">
            Tamanho (opcional)
          </label>
          <select
            id="tamanho"
            value={tamanho}
            disabled={ocupado}
            onChange={(e) => setTamanho(e.target.value as Tamanho | "")}
            className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 text-texto"
          >
            <option value="">Padrão do formato</option>
            <option value="curto">Curto (até 40 palavras)</option>
            <option value="medio">Médio (40 a 90 palavras)</option>
            <option value="longo">Longo (90 a 160 palavras)</option>
          </select>
        </div>

        <div>
          <label htmlFor="contexto" className="block text-sm font-medium">
            Contexto (opcional)
          </label>
          <textarea
            id="contexto"
            value={contexto}
            disabled={ocupado}
            maxLength={600}
            rows={4}
            onChange={(e) => setContexto(e.target.value)}
            aria-describedby="ajuda-contexto"
            placeholder="Horários, local, campanha. Só o que está aqui entra como fato na legenda."
            className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 py-2 text-texto placeholder:text-apoio"
          />
          <p id="ajuda-contexto" className="text-sm text-apoio">
            Recomendado em vídeos e bastidores. {contexto.length}/600
          </p>
        </div>

        {/* No celular o botão fica fixo no rodapé. */}
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-borda bg-fundo p-3 lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0">
          <button
            type="button"
            onClick={() => void aoGerar()}
            disabled={!podeGerar}
            className="w-full rounded-lg bg-forte px-6 text-base font-semibold text-forte-texto hover:bg-hover"
          >
            {ocupado ? "Gerando..." : "Gerar legenda"}
          </button>
        </div>
      </section>

      <section
        aria-labelledby="titulo-legenda"
        ref={resultadoRef}
        tabIndex={-1}
        className="min-w-0 outline-none"
        aria-busy={ocupado}
      >
        <h2 id="titulo-legenda" className="mb-3 text-xl font-semibold">
          Legenda
        </h2>
        {erro && <MensagemErro className="mb-4">{erro}</MensagemErro>}
        {ocupado && versoes.length === 0 ? (
          <TrilhaCircuito />
        ) : versoes.length > 0 ? (
          <div className="relative">
            {ocupado && (
              <div className="absolute inset-0 z-10 flex items-start justify-center rounded-lg bg-fundo/80 pt-6">
                <TrilhaCircuito />
              </div>
            )}
            <Resultado
              versoes={versoes}
              ativa={ativa}
              onAtiva={setAtiva}
              ocupado={ocupado}
              onAjustar={aoAjustar}
              onAtualizar={atualizar}
            />
          </div>
        ) : (
          !erro && (
            <p className="rounded-lg bg-cartao p-6 text-apoio">
              {imagens.length === 0 ? "Envie uma imagem para começar." : "Escolha o neuro e toque em Gerar legenda."}
            </p>
          )
        )}
      </section>
    </main>
  );
}

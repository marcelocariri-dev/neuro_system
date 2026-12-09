"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Cabecalho } from "@/components/Cabecalho";
import { MensagemErro } from "@/components/MensagemErro";
import { GrupoRadio } from "@/components/GrupoRadio";
import { CHAVE_ABRIR, copiar, favoritarApi } from "@/lib/cliente";
import type { LegendaResposta, Neuro } from "@/lib/schema";
import { FORMATO_ROTULO, NOMES_NEURO } from "@/lib/textos";

type Filtro = "todos" | Neuro;
const BOTAO = "rounded-lg border border-borda bg-fundo px-4 text-sm font-medium text-sec hover:bg-cartao";

export default function Historico() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [favoritas, setFavoritas] = useState(false);
  const [pagina, setPagina] = useState(1);
  const [itens, setItens] = useState<LegendaResposta[]>([]);
  const [haMais, setHaMais] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [aberta, setAberta] = useState<number | null>(null);
  const [copiada, setCopiada] = useState<number | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    const p = new URLSearchParams({ pagina: String(pagina) });
    if (filtro !== "todos") p.set("neuro", filtro);
    if (busca) p.set("q", busca);
    if (favoritas) p.set("favoritas", "1");
    try {
      const r = await fetch(`/api/historico?${p}`);
      if (r.status === 401) {
        window.location.href = "/login";
        return;
      }
      const d = await r.json();
      if (!r.ok) throw new Error(d.erro);
      setItens(d.itens);
      setHaMais(d.ha_mais);
    } catch (e) {
      setErro((e as Error).message || "Não foi possível carregar o histórico agora. Tente de novo em instantes.");
    } finally {
      setCarregando(false);
    }
  }, [pagina, filtro, busca, favoritas]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  function reusar(item: LegendaResposta) {
    sessionStorage.setItem(CHAVE_ABRIR, JSON.stringify(item));
    router.push("/");
  }

  async function alternar(item: LegendaResposta) {
    try {
      await favoritarApi(item.id, !item.favorita);
      setItens((l) => l.map((x) => (x.id === item.id ? { ...x, favorita: !x.favorita } : x)));
    } catch (e) {
      setErro((e as Error).message);
    }
  }

  return (
    <>
      <Cabecalho />
      <main className="mx-auto max-w-4xl space-y-5 px-4 py-6">
        <h1 className="text-xl font-semibold">Histórico</h1>

        <form
          role="search"
          className="grid gap-3 sm:grid-cols-[1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            setPagina(1);
            setBusca(q.trim());
          }}
        >
          <div>
            <label htmlFor="busca" className="block text-sm font-medium">
              Buscar no texto
            </label>
            <input
              id="busca"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 text-texto"
            />
          </div>
          <button type="submit" className="self-end rounded-lg bg-forte px-6 font-medium text-forte-texto hover:bg-hover">
            Buscar
          </button>
        </form>

        <div className="grid items-end gap-4 sm:grid-cols-[minmax(0,420px)_auto]">
          <GrupoRadio<Filtro>
            rotulo="Neuro"
            valor={filtro}
            onChange={(v) => {
              setPagina(1);
              setFiltro(v);
            }}
            opcoes={[
              { valor: "todos", rotulo: "Todos" },
              { valor: "pablo", rotulo: "Dr. Pablo" },
              { valor: "bartolomeu", rotulo: "Dr. Bartolomeu" },
            ]}
          />
          <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
            <input
              type="checkbox"
              checked={favoritas}
              onChange={(e) => {
                setPagina(1);
                setFavoritas(e.target.checked);
              }}
            />
            Só favoritas
          </label>
        </div>

        {erro && <MensagemErro>{erro}</MensagemErro>}
        {carregando && <p role="status" className="text-apoio">Carregando...</p>}
        {!carregando && !erro && itens.length === 0 && <p className="text-apoio">Nenhuma legenda encontrada.</p>}

        <ul className="space-y-3">
          {itens.map((it) => {
            const aberto = aberta === it.id;
            return (
              <li key={it.id} className="rounded-lg bg-cartao p-4">
                <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-apoio">
                  <span className="font-medium text-texto">
                    {NOMES_NEURO[it.neuro]} · {FORMATO_ROTULO[it.formato]}
                  </span>
                  <span>v{it.versao}</span>
                  {it.criado_em && <span>{new Date(it.criado_em).toLocaleString("pt-BR")}</span>}
                  {it.substituida && <span>substituída</span>}
                  {it.aprovada && <span>aprovada ✓</span>}
                  {it.favorita && <span>favorita ★</span>}
                </div>
                <p className={`legenda-texto ${aberto ? "" : "line-clamp-3"}`}>{it.legenda}</p>
                {aberto && <p className="mt-2 text-sm font-medium break-words">{it.hashtags.join(" ")}</p>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" className={BOTAO} aria-expanded={aberto} onClick={() => setAberta(aberto ? null : it.id)}>
                    {aberto ? "Recolher" : "Abrir"}
                  </button>
                  <button type="button" className={BOTAO} onClick={() => reusar(it)}>
                    Reusar ou ajustar
                  </button>
                  <button
                    type="button"
                    className={BOTAO}
                    onClick={async () => {
                      if (await copiar(it.legenda)) {
                        setCopiada(it.id);
                        setTimeout(() => setCopiada(null), 2000);
                      }
                    }}
                  >
                    {copiada === it.id ? "Copiado" : "Copiar legenda"}
                  </button>
                  <button type="button" className={BOTAO} aria-pressed={it.favorita} onClick={() => alternar(it)}>
                    {it.favorita ? "Desfavoritar" : "Favoritar"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="flex gap-2">
          <button type="button" className={BOTAO} disabled={pagina <= 1 || carregando} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </button>
          <span className="flex min-h-11 items-center text-sm text-apoio">Página {pagina}</span>
          <button type="button" className={BOTAO} disabled={!haMais || carregando} onClick={() => setPagina(pagina + 1)}>
            Próxima
          </button>
        </div>
      </main>
    </>
  );
}

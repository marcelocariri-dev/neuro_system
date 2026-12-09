"use client";

import { useEffect, useState } from "react";
import { Cabecalho } from "@/components/Cabecalho";
import { MensagemErro } from "@/components/MensagemErro";
import { FORMATO_ROTULO, NOMES_NEURO } from "@/lib/textos";

type Estilo = { id: number; formato: "foto" | "video"; texto: string; criado_em: string };
type Dados = { pablo: Estilo[]; bartolomeu: Estilo[] };

export default function Estilos() {
  const [dados, setDados] = useState<Dados | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch("/api/estilos");
        if (r.status === 401) {
          window.location.href = "/login";
          return;
        }
        const d = await r.json();
        if (!r.ok) throw new Error(d.erro);
        setDados(d);
      } catch (e) {
        setErro((e as Error).message || "Não foi possível carregar os estilos agora. Tente de novo em instantes.");
      }
    })();
  }, []);

  return (
    <>
      <Cabecalho />
      <main className="mx-auto max-w-4xl space-y-6 px-4 py-6">
        <h1 className="text-xl font-semibold">Estilos aprovados</h1>
        <p className="text-sm text-apoio">
          Textos marcados com “Esse ficou bom”. Os 3 mais recentes de cada neuro e formato entram como referência de
          voz nas próximas legendas, sem nunca misturar os neuros.
        </p>
        {erro && <MensagemErro>{erro}</MensagemErro>}
        {!dados && !erro && <p role="status" className="text-apoio">Carregando...</p>}
        {dados &&
          (["pablo", "bartolomeu"] as const).map((n) => (
            <section key={n} aria-labelledby={`estilos-${n}`} className="space-y-3">
              <h2 id={`estilos-${n}`} className="text-lg font-semibold">
                {NOMES_NEURO[n]}
              </h2>
              {dados[n].length === 0 && <p className="text-apoio">Nenhum estilo aprovado ainda.</p>}
              <ul className="space-y-3">
                {dados[n].map((e) => (
                  <li key={e.id} className="rounded-lg bg-cartao p-4">
                    <p className="mb-2 text-sm text-apoio">
                      {FORMATO_ROTULO[e.formato]} · {new Date(e.criado_em).toLocaleDateString("pt-BR")}
                    </p>
                    <p className="legenda-texto">{e.texto}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
      </main>
    </>
  );
}

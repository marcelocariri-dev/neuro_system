"use client";

import { useState } from "react";
import type { Ajuste } from "@/lib/schema";
import { MensagemErro } from "./MensagemErro";

const BOTOES: { ajuste: Ajuste; rotulo: string }[] = [
  { ajuste: "novo", rotulo: "Novo" },
  { ajuste: "aumentar", rotulo: "Aumentar" },
  { ajuste: "diminuir", rotulo: "Diminuir" },
  { ajuste: "editar", rotulo: "Editar" },
  { ajuste: "humanizar", rotulo: "Humanizar" },
  { ajuste: "trocar_neuro", rotulo: "Trocar neuro" },
  { ajuste: "mais_formal", rotulo: "Formal" },
  { ajuste: "mais_proximo", rotulo: "Próximo" },
  { ajuste: "hashtags_novas", rotulo: "Hashtags novas" },
];

export function Ajustes({
  ocupado,
  onAjustar,
}: {
  ocupado: boolean;
  onAjustar: (a: Ajuste, instrucao: string) => void;
}) {
  const [instrucao, setInstrucao] = useState("");
  const [faltou, setFaltou] = useState(false);

  function clicar(a: Ajuste) {
    if (a === "editar" && !instrucao.trim()) {
      setFaltou(true);
      document.getElementById("instrucao-ajuste")?.focus();
      return;
    }
    setFaltou(false);
    onAjustar(a, instrucao.trim());
    if (a === "editar") setInstrucao("");
  }

  return (
    <section aria-label="Ajustes" className="space-y-2">
      <h3 className="text-sm font-semibold">Ajustes</h3>
      <div className="rolagem-x -mx-1 px-1 pb-1">
        <div className="flex flex-nowrap gap-2 sm:flex-wrap">
          {BOTOES.map((b) => (
            <button
              key={b.ajuste}
              type="button"
              disabled={ocupado}
              onClick={() => clicar(b.ajuste)}
              className="shrink-0 whitespace-nowrap rounded-lg border border-borda bg-fundo px-4 text-sm font-medium text-sec hover:bg-cartao"
            >
              {b.rotulo}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="instrucao-ajuste" className="block text-sm font-medium">
          Instrução extra (opcional; em “Editar”, diga o que mudar)
        </label>
        <input
          id="instrucao-ajuste"
          type="text"
          value={instrucao}
          maxLength={600}
          onChange={(e) => {
            setInstrucao(e.target.value);
            setFaltou(false);
          }}
          placeholder="ex.: pela metade"
          aria-invalid={faltou}
          aria-describedby={faltou ? "erro-instrucao" : undefined}
          className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 text-texto placeholder:text-apoio"
        />
        {faltou && <MensagemErro id="erro-instrucao" className="mt-2">Diga o que deve mudar na legenda.</MensagemErro>}
      </div>
    </section>
  );
}

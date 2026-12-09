"use client";

import { useRef, type KeyboardEvent } from "react";

export type OpcaoRadio<T extends string> = { valor: T; rotulo: string; apoio?: string };

/** Escolha exclusiva acessível (radiogroup com setas). Nunca multisseleção. */
export function GrupoRadio<T extends string>({
  rotulo,
  opcoes,
  valor,
  onChange,
  desabilitado,
  grande,
  descritoPor,
}: {
  rotulo: string;
  opcoes: OpcaoRadio<T>[];
  valor: T | null;
  onChange: (v: T) => void;
  desabilitado?: boolean;
  grande?: boolean;
  descritoPor?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const idRotulo = `rotulo-${rotulo.replace(/\W+/g, "-")}`;

  function teclas(e: KeyboardEvent, i: number) {
    const delta = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const j = (i + delta + opcoes.length) % opcoes.length;
    onChange(opcoes[j].valor);
    refs.current[j]?.focus();
  }

  const tabbable = valor ? opcoes.findIndex((o) => o.valor === valor) : 0;

  return (
    <div>
      <div id={idRotulo} className="mb-1 text-sm font-medium">
        {rotulo}
      </div>
      <div role="radiogroup" aria-labelledby={idRotulo} aria-describedby={descritoPor} className="grid grid-cols-2 gap-2">
        {opcoes.map((o, i) => {
          const marcado = o.valor === valor;
          return (
            <button
              key={o.valor}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={marcado}
              tabIndex={i === tabbable ? 0 : -1}
              disabled={desabilitado}
              onClick={() => onChange(o.valor)}
              onKeyDown={(e) => teclas(e, i)}
              className={`rounded-lg border px-3 text-left transition-colors ${grande ? "min-h-16 py-2" : "min-h-11 py-1"} ${
                marcado
                  ? "border-forte bg-forte text-forte-texto"
                  : "border-borda bg-fundo text-texto hover:bg-cartao"
              }`}
            >
              <span className="block font-semibold">{o.rotulo}</span>
              {o.apoio && (
                <span className={`block text-xs ${marcado ? "text-forte-texto" : "text-apoio"}`}>{o.apoio}</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

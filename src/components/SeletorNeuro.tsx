"use client";

import type { Neuro } from "@/lib/schema";
import { GrupoRadio } from "./GrupoRadio";

export function SeletorNeuro({
  valor,
  onChange,
  desabilitado,
}: {
  valor: Neuro | null;
  onChange: (n: Neuro) => void;
  desabilitado?: boolean;
}) {
  return (
    <div>
      <GrupoRadio<Neuro>
        rotulo="Quem escreve"
        valor={valor}
        onChange={onChange}
        desabilitado={desabilitado}
        grande
        descritoPor="apoio-neuro"
        opcoes={[
          { valor: "pablo", rotulo: "Dr. Pablo", apoio: "Acolhedor, fala com o paciente" },
          { valor: "bartolomeu", rotulo: "Dr. Bartolomeu", apoio: "Solene, fala em nome da equipe" },
        ]}
      />
      <p id="apoio-neuro" className="mt-1 text-sm text-apoio" role="status">
        {valor ? "" : "Escolha um neuro: Dr. Pablo ou Dr. Bartolomeu."}
      </p>
    </div>
  );
}

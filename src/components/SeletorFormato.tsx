"use client";

import type { Formato } from "@/lib/schema";
import { GrupoRadio } from "./GrupoRadio";

export function SeletorFormato({
  valor,
  onChange,
  desabilitado,
}: {
  valor: Formato;
  onChange: (f: Formato) => void;
  desabilitado?: boolean;
}) {
  return (
    <GrupoRadio<Formato>
      rotulo="Formato"
      valor={valor}
      onChange={onChange}
      desabilitado={desabilitado}
      opcoes={[
        { valor: "foto", rotulo: "Foto" },
        { valor: "video", rotulo: "Vídeo" },
      ]}
    />
  );
}

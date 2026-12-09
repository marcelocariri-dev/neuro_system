import { FORMATOS, MSG, NEUROS, TAMANHOS, type Formato, type Neuro, type Tamanho } from "./schema";

export type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };

/** Aceita somente "pablo" ou "bartolomeu"; qualquer outro valor (inclusive "os dois") é recusado. */
export function validarNeuro(valor: unknown): Resultado<Neuro> {
  if (typeof valor === "string" && (NEUROS as readonly string[]).includes(valor)) {
    return { ok: true, valor: valor as Neuro };
  }
  return { ok: false, erro: MSG.neuro };
}

export type CamposGerar = { neuro: Neuro; formato: Formato; contexto: string; tamanho?: Tamanho };

export function validarCamposGerar(entrada: {
  neuro: unknown;
  formato: unknown;
  contexto: unknown;
  tamanho: unknown;
}): Resultado<CamposGerar> {
  const neuro = validarNeuro(entrada.neuro);
  if (!neuro.ok) return neuro;
  if (typeof entrada.formato !== "string" || !(FORMATOS as readonly string[]).includes(entrada.formato)) {
    return { ok: false, erro: MSG.formato };
  }
  let contexto = "";
  if (entrada.contexto !== null && entrada.contexto !== undefined && entrada.contexto !== "") {
    if (typeof entrada.contexto !== "string") return { ok: false, erro: MSG.entrada };
    contexto = entrada.contexto.trim();
    if (contexto.length > 600) return { ok: false, erro: MSG.contexto };
  }
  let tamanho: Tamanho | undefined;
  if (entrada.tamanho !== null && entrada.tamanho !== undefined && entrada.tamanho !== "") {
    if (typeof entrada.tamanho !== "string" || !(TAMANHOS as readonly string[]).includes(entrada.tamanho)) {
      return { ok: false, erro: MSG.tamanho };
    }
    tamanho = entrada.tamanho as Tamanho;
  }
  return { ok: true, valor: { neuro: neuro.valor, formato: entrada.formato as Formato, contexto, tamanho } };
}

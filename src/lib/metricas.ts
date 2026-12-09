import type { Metricas } from "./schema";

export const LIMITE_GANCHO = 125;

export function contarPalavras(texto: string): number {
  return texto.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;
}

/** O gancho está ok quando a primeira frase termina dentro dos primeiros 125 caracteres. */
export function ganchoOk(texto: string): boolean {
  const t = texto.trim();
  if (t.length <= LIMITE_GANCHO) return true;
  return /[.!?…\n]/.test(t.slice(0, LIMITE_GANCHO));
}

/** Calculadas no servidor, nunca pelo modelo. */
export function calcularMetricas(texto: string): Metricas {
  return { caracteres: texto.length, palavras: contarPalavras(texto), gancho_ok: ganchoOk(texto) };
}

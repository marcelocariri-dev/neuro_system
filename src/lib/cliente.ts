// Utilidades do navegador: validação e redução de imagem, chamadas à API.
import type { Ajuste, LegendaResposta, Neuro, Formato, Tamanho } from "./schema";
import { MSG } from "./textos";

export const MAX_ORIGINAL = 10 * 1024 * 1024;
const TIPOS = ["image/jpeg", "image/png", "image/webp"];

export type ImagemLocal = {
  id: string;
  nome: string;
  previewUrl: string;
  /** JPEG reduzido (maior lado 1568 px) enviado em /api/gerar. */
  arquivo: File;
  /** JPEG menor (1024 px) guardado em memória para os ajustes. */
  base64Ajuste: string;
};

export function arquivoValido(f: File): boolean {
  const tipoOk = TIPOS.includes(f.type) || (!f.type && /\.(jpe?g|png|webp)$/i.test(f.name));
  return tipoOk && f.size > 0 && f.size <= MAX_ORIGINAL;
}

function paraBlob(canvas: HTMLCanvasElement, qualidade: number): Promise<Blob> {
  return new Promise((ok, falha) =>
    canvas.toBlob((b) => (b ? ok(b) : falha(new Error("blob"))), "image/jpeg", qualidade),
  );
}

async function reduzir(fonte: ImageBitmap, maiorLado: number, qualidade: number, limiteBytes: number): Promise<Blob> {
  const escala = Math.min(1, maiorLado / Math.max(fonte.width, fonte.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(fonte.width * escala));
  canvas.height = Math.max(1, Math.round(fonte.height * escala));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(fonte, 0, 0, canvas.width, canvas.height);
  let q = qualidade;
  let blob = await paraBlob(canvas, q);
  while (blob.size > limiteBytes && q > 0.45) {
    q -= 0.15;
    blob = await paraBlob(canvas, q);
  }
  return blob;
}

function blobParaBase64(blob: Blob): Promise<string> {
  return new Promise((ok, falha) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1] ?? "");
    r.onerror = () => falha(new Error("leitura"));
    r.readAsDataURL(blob);
  });
}

/** Valida o original, reduz para o envio (1568 px, JPEG ~0.85) e gera a versão pequena para ajustes. */
export async function prepararImagem(f: File): Promise<ImagemLocal> {
  if (!arquivoValido(f)) throw new Error("arquivo");
  const bitmap = await createImageBitmap(f);
  try {
    const grande = await reduzir(bitmap, 1568, 0.85, 1_000_000);
    const pequena = await reduzir(bitmap, 1024, 0.7, 250_000);
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      nome: f.name,
      previewUrl: URL.createObjectURL(grande),
      arquivo: new File([grande], "imagem.jpg", { type: "image/jpeg" }),
      base64Ajuste: await blobParaBase64(pequena),
    };
  } finally {
    bitmap.close();
  }
}

export class ErroApi extends Error {
  constructor(
    mensagem: string,
    public status: number,
  ) {
    super(mensagem);
  }
}

async function tratar<T>(resp: Response): Promise<T> {
  let dados: unknown = null;
  try {
    dados = await resp.json();
  } catch {
    /* corpo não é JSON (ex.: 413 da plataforma) */
  }
  if (resp.status === 401 && typeof window !== "undefined") {
    window.location.href = "/login";
  }
  if (!resp.ok) {
    const msg = (dados as { erro?: string } | null)?.erro;
    throw new ErroApi(msg ?? (resp.status === 413 ? MSG.arquivo : MSG.ia), resp.status);
  }
  return dados as T;
}

export type PedidoGerar = {
  imagens: ImagemLocal[];
  neuro: Neuro;
  formato: Formato;
  contexto: string;
  tamanho: Tamanho | "";
};

export async function gerar(p: PedidoGerar): Promise<LegendaResposta> {
  const f = new FormData();
  for (const i of p.imagens) f.append("imagens", i.arquivo);
  f.set("neuro", p.neuro);
  f.set("formato", p.formato);
  if (p.contexto.trim()) f.set("contexto", p.contexto.trim());
  if (p.tamanho) f.set("tamanho", p.tamanho);
  return tratar(await fetch("/api/gerar", { method: "POST", body: f }));
}

export async function ajustar(p: {
  legenda_id: number;
  ajuste: Ajuste;
  instrucao?: string;
  neuro?: Neuro;
  imagens?: string[];
}): Promise<LegendaResposta> {
  return tratar(
    await fetch("/api/ajustar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(p),
    }),
  );
}

export async function aprovar(legenda_id: number) {
  return tratar<{ ok: true }>(
    await fetch("/api/aprovar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ legenda_id }),
    }),
  );
}

export async function favoritarApi(legenda_id: number, favorita: boolean) {
  return tratar<{ ok: true }>(
    await fetch("/api/favoritar", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ legenda_id, favorita }),
    }),
  );
}

export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = texto;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

export const CHAVE_ABRIR = "nl_abrir";

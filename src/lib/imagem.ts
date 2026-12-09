import { createHash } from "node:crypto";
import sharp from "sharp";

export const MAX_BYTES = 10 * 1024 * 1024;
export const MAX_LADO = 1568;
export const MAX_IMAGENS = 4;
const FORMATOS_OK = new Set(["jpeg", "png", "webp"]);

export class ErroImagem extends Error {
  constructor() {
    super("imagem_invalida");
    this.name = "ErroImagem";
  }
}

export type ImagemProcessada = { jpeg: Buffer; base64: string; hash: string };

/** Valida pelo conteúdo real (nunca pelo nome ou tipo declarado), redimensiona e re-encoda em JPEG. */
export async function processarImagem(entrada: Buffer): Promise<ImagemProcessada> {
  if (entrada.length === 0 || entrada.length > MAX_BYTES) throw new ErroImagem();
  try {
    const meta = await sharp(entrada, { limitInputPixels: 100_000_000 }).metadata();
    if (!meta.format || !FORMATOS_OK.has(meta.format)) throw new ErroImagem();
    const jpeg = await sharp(entrada, { limitInputPixels: 100_000_000 })
      .rotate()
      .resize({ width: MAX_LADO, height: MAX_LADO, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 85 })
      .toBuffer();
    return {
      jpeg,
      base64: jpeg.toString("base64"),
      hash: createHash("sha256").update(jpeg).digest("hex"),
    };
  } catch (e) {
    if (e instanceof ErroImagem) throw e;
    throw new ErroImagem();
  }
}

export async function processarVarias(buffers: Buffer[]): Promise<ImagemProcessada[]> {
  if (buffers.length < 1 || buffers.length > MAX_IMAGENS) throw new ErroImagem();
  return Promise.all(buffers.map(processarImagem));
}

/** Hash único do conjunto de imagens (para reconhecer reenvios sem guardar a imagem). */
export function hashConjunto(imgs: ImagemProcessada[]): string {
  return createHash("sha256").update(imgs.map((i) => i.hash).join("|")).digest("hex");
}

// Cookie de sessão assinado com HMAC-SHA256 (Web Crypto: funciona no middleware e nas rotas).
export const COOKIE_SESSAO = "nl_sessao";
export const DURACAO_SESSAO_S = 60 * 60 * 24 * 30;

const enc = new TextEncoder();

function paraBase64Url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function deBase64Url(s: string): Uint8Array | null {
  try {
    const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (s.length % 4)) % 4);
    const bin = atob(b64);
    return Uint8Array.from(bin, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function chave(segredo: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", enc.encode(segredo), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify",
  ]);
}

export type PayloadSessao = { sid: string; exp: number };

export async function criarToken(segredo: string, sid: string, agoraS = Math.floor(Date.now() / 1000)): Promise<string> {
  const payload: PayloadSessao = { sid, exp: agoraS + DURACAO_SESSAO_S };
  const p = paraBase64Url(enc.encode(JSON.stringify(payload)));
  const mac = await crypto.subtle.sign("HMAC", await chave(segredo), enc.encode(p));
  return `${p}.${paraBase64Url(new Uint8Array(mac))}`;
}

export async function verificarToken(
  token: string | undefined | null,
  segredo: string | undefined,
  agoraS = Math.floor(Date.now() / 1000),
): Promise<PayloadSessao | null> {
  if (!token || !segredo) return null;
  const partes = token.split(".");
  if (partes.length !== 2) return null;
  const [p, m] = partes;
  const mac = deBase64Url(m);
  if (!mac) return null;
  // crypto.subtle.verify compara em tempo constante.
  const ok = await crypto.subtle.verify("HMAC", await chave(segredo), mac as BufferSource, enc.encode(p));
  if (!ok) return null;
  const bytes = deBase64Url(p);
  if (!bytes) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as PayloadSessao;
    if (typeof payload.sid !== "string" || typeof payload.exp !== "number" || payload.exp < agoraS) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Compara duas senhas em tempo constante (compara os SHA-256 de ambas). */
export async function senhaConfere(informada: string, esperada: string | undefined): Promise<boolean> {
  if (!esperada) return false;
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(informada)),
    crypto.subtle.digest("SHA-256", enc.encode(esperada)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export function lerCookie(header: string | null | undefined, nome: string): string | undefined {
  if (!header) return undefined;
  for (const par of header.split(";")) {
    const i = par.indexOf("=");
    if (i < 0) continue;
    if (par.slice(0, i).trim() === nome) return decodeURIComponent(par.slice(i + 1).trim());
  }
  return undefined;
}

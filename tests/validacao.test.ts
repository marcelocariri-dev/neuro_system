import { beforeAll, describe, expect, it } from "vitest";
import { POST as ajustar } from "@/app/api/ajustar/route";
import { POST as gerar } from "@/app/api/gerar/route";
import { COOKIE_SESSAO, criarToken, verificarToken } from "@/lib/sessao";
import { validarCamposGerar, validarNeuro } from "@/lib/validacao";

const MSG = "Escolha um neuro: Dr. Pablo ou Dr. Bartolomeu.";
const SEGREDO = "x".repeat(40);

describe("validarNeuro (caso 2)", () => {
  it.each(["os dois", "", "Pablo", "PABLO", "pablo ", "ambos", undefined, null, 1, ["pablo"]])("recusa %j", (v) => {
    expect(validarNeuro(v)).toEqual({ ok: false, erro: MSG });
  });
  it.each(["pablo", "bartolomeu"])("aceita %s", (v) => {
    expect(validarNeuro(v)).toEqual({ ok: true, valor: v });
  });
});

describe("validarCamposGerar", () => {
  const base = { neuro: "pablo", formato: "foto", contexto: "", tamanho: null };
  it("aceita entrada válida", () => {
    expect(validarCamposGerar(base).ok).toBe(true);
  });
  it("neuro inválido tem prioridade", () => {
    expect(validarCamposGerar({ ...base, neuro: "os dois", formato: "xxx" })).toEqual({ ok: false, erro: MSG });
  });
  it("recusa formato, tamanho e contexto inválidos", () => {
    expect(validarCamposGerar({ ...base, formato: "gif" }).ok).toBe(false);
    expect(validarCamposGerar({ ...base, tamanho: "enorme" }).ok).toBe(false);
    expect(validarCamposGerar({ ...base, contexto: "a".repeat(601) }).ok).toBe(false);
    expect(validarCamposGerar({ ...base, contexto: "a".repeat(600) }).ok).toBe(true);
  });
});

describe("rotas: neuro inválido devolve 400 com a mensagem exata", () => {
  let cookie = "";
  beforeAll(async () => {
    process.env.SESSION_SECRET = SEGREDO;
    cookie = `${COOKIE_SESSAO}=${await criarToken(SEGREDO, "teste")}`;
  });

  const formGerar = (neuro?: string) => {
    const f = new FormData();
    if (neuro !== undefined) f.set("neuro", neuro);
    f.set("formato", "foto");
    f.set("imagens", new File([new Uint8Array([1, 2, 3])], "a.jpg", { type: "image/jpeg" }));
    return new Request("http://x/api/gerar", { method: "POST", body: f, headers: { cookie } });
  };

  it.each([["os dois"], [""], [undefined]])("/api/gerar com neuro %j", async (neuro) => {
    const r = await gerar(formGerar(neuro));
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ erro: MSG });
  });

  it("/api/gerar sem sessão devolve 401", async () => {
    const f = new FormData();
    f.set("neuro", "pablo");
    const r = await gerar(new Request("http://x/api/gerar", { method: "POST", body: f }));
    expect(r.status).toBe(401);
  });

  it("/api/gerar com imagem inválida devolve a mensagem de arquivo (nada vai ao modelo)", async () => {
    const r = await gerar(formGerar("pablo"));
    expect(r.status).toBe(400);
    expect((await r.json()).erro).toBe("Não foi possível ler a imagem. Envie JPG, PNG ou WebP de até 10 MB.");
  });

  it.each(["os dois", "", null])("/api/ajustar trocar_neuro com neuro %j", async (neuro) => {
    const r = await ajustar(
      new Request("http://x/api/ajustar", {
        method: "POST",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify({ legenda_id: 1, ajuste: "trocar_neuro", neuro }),
      }),
    );
    expect(r.status).toBe(400);
    expect(await r.json()).toEqual({ erro: MSG });
  });
});

describe("sessão assinada", () => {
  it("valida, rejeita adulteração e expiração", async () => {
    const t = await criarToken(SEGREDO, "abc", 1000);
    expect((await verificarToken(t, SEGREDO, 1001))?.sid).toBe("abc");
    expect(await verificarToken(t, "y".repeat(40), 1001)).toBeNull();
    expect(await verificarToken(t + "a", SEGREDO, 1001)).toBeNull();
    expect(await verificarToken(t, SEGREDO, 1000 + 60 * 60 * 24 * 31)).toBeNull();
    expect(await verificarToken("lixo", SEGREDO)).toBeNull();
    expect(await verificarToken(undefined, SEGREDO)).toBeNull();
  });
});

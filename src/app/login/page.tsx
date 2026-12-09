"use client";

import { useState, type FormEvent } from "react";
import { Cabecalho } from "@/components/Cabecalho";
import { MensagemErro } from "@/components/MensagemErro";

export default function Login() {
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ senha }),
      });
      if (r.ok) {
        window.location.href = "/";
        return;
      }
      const d = (await r.json().catch(() => null)) as { erro?: string } | null;
      setErro(d?.erro ?? "Não foi possível entrar agora. Tente de novo em instantes.");
    } catch {
      setErro("Não foi possível entrar agora. Tente de novo em instantes.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <>
      <Cabecalho semMenu />
      <main className="mx-auto max-w-sm px-4 py-12">
        <h1 className="mb-6 text-xl font-semibold">Entrar</h1>
        <form onSubmit={entrar} className="space-y-4">
          <div>
            <label htmlFor="senha" className="block text-sm font-medium">
              Senha
            </label>
            <input
              id="senha"
              type="password"
              autoComplete="current-password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="mt-1 w-full rounded-lg border border-borda bg-cartao px-3 text-texto"
            />
          </div>
          {erro && <MensagemErro>{erro}</MensagemErro>}
          <button
            type="submit"
            disabled={enviando || !senha}
            className="w-full rounded-lg bg-forte px-6 font-semibold text-forte-texto hover:bg-hover"
          >
            {enviando ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </main>
    </>
  );
}

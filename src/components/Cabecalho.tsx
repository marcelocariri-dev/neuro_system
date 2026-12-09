"use client";

import Link from "next/link";
import { Logo } from "./Logo";

const link =
  "inline-flex min-h-11 items-center rounded px-3 text-sm font-medium text-prata hover:bg-aco hover:text-branco";

export function Cabecalho({ semMenu = false }: { semMenu?: boolean }) {
  async function sair() {
    await fetch("/api/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <header className="bg-gradient-to-b from-grafite to-ardosia text-branco">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2">
        <Link href="/" className="flex min-h-11 items-center gap-3 rounded">
          <Logo tamanho={40} />
          <span className="text-xl font-semibold">NeuroLegenda</span>
        </Link>
        {!semMenu && (
          <nav aria-label="Principal" className="flex items-center">
            <Link href="/historico" className={link}>
              Histórico
            </Link>
            <Link href="/estilos" className={link}>
              Estilos
            </Link>
            <button type="button" onClick={sair} className={link}>
              Sair
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}

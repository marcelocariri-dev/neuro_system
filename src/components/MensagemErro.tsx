import type { ReactNode } from "react";

/** Erro sempre com ícone e texto. Fundo claro nos dois temas, para o contraste. */
export function MensagemErro({ children, id, className = "" }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <div
      id={id}
      role="alert"
      className={`flex items-start gap-2 rounded-lg border-l-4 border-erro bg-branco p-3 text-sm text-azul-noite ${className}`}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="mt-0.5 shrink-0 text-erro">
        <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M12 7v6M12 16.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>{children}</span>
    </div>
  );
}

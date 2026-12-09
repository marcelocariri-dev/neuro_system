import type { Alerta } from "@/lib/schema";

const TITULOS: Record<string, string> = {
  paciente_identificavel: "Paciente identificável",
  autorizacao_imagem: "Autorização de imagem",
  promessa_resultado: "Promessa de resultado",
  autopromocao: "Autopromoção",
  dado_inventado: "Dado possivelmente inventado",
  outro: "Confira antes de publicar",
};
const GRAVES = new Set(["paciente_identificavel", "promessa_resultado", "dado_inventado"]);

function Icone({ grave }: { grave: boolean }) {
  return grave ? (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="mt-0.5 shrink-0 text-erro">
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7v6M12 16.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="mt-0.5 shrink-0 text-aviso">
      <path d="M12 3 2 20h20L12 3Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
      <path d="M12 10v4.5M12 17.5v.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

/** Alertas sempre com ícone e texto (nunca só a cor). O fundo é claro nos dois temas para manter o contraste. */
export function Alertas({ alertas }: { alertas: Alerta[] }) {
  if (alertas.length === 0) return null;
  return (
    <section aria-label="Alertas" className="space-y-2">
      <h3 className="text-sm font-semibold">Alertas</h3>
      <ul className="space-y-2">
        {alertas.map((a, i) => {
          const grave = GRAVES.has(a.tipo);
          return (
            <li
              key={i}
              className={`flex gap-2 rounded-lg border-l-4 bg-branco p-3 text-sm text-azul-noite ${
                grave ? "border-erro" : "border-aviso"
              }`}
            >
              <Icone grave={grave} />
              <span>
                <strong className="font-semibold">{TITULOS[a.tipo] ?? TITULOS.outro}: </strong>
                {a.mensagem}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

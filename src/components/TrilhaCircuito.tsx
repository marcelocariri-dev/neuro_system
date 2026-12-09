/** Único momento animado: uma trilha de circuito (linha Aço com nós) se desenha da esquerda para a direita. */
export function TrilhaCircuito() {
  const nos = [
    [30, 60],
    [110, 30],
    [190, 60],
    [260, 90],
    [340, 60],
    [420, 30],
    [490, 60],
  ];
  const d = nos.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-12">
      <svg className="trilha-animada w-full max-w-md" viewBox="0 0 520 120" aria-hidden="true">
        <path d={d} pathLength={1} className="trilha-linha" />
        {nos.map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={7} className="trilha-no" style={{ animationDelay: `${(i / nos.length) * 1.7}s` }} />
        ))}
      </svg>
      {/* Com prefers-reduced-motion: linha de estado estática */}
      <div className="trilha-estatica h-0.5 w-full max-w-md bg-aco" aria-hidden="true" />
      <p className="text-base font-medium">Analisando a imagem</p>
    </div>
  );
}

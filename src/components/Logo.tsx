import Image from "next/image";

/** Logo sobre fundo escuro (cabeçalho e tema escuro). Área livre e tamanho mínimo de 32 px respeitados. */
export function Logo({ tamanho = 40 }: { tamanho?: number }) {
  return (
    <Image
      src="/logo-escuro.png"
      alt="NeuroLegenda"
      width={tamanho}
      height={tamanho}
      unoptimized
      priority
      style={{ width: Math.max(32, tamanho), height: Math.max(32, tamanho) }}
    />
  );
}

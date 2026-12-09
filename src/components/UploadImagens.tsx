"use client";

import { useRef, useState } from "react";
import { arquivoValido, prepararImagem, type ImagemLocal } from "@/lib/cliente";
import { MSG } from "@/lib/textos";
import { MensagemErro } from "./MensagemErro";

const MAX = 4;

export function UploadImagens({
  imagens,
  onChange,
  desabilitado,
}: {
  imagens: ImagemLocal[];
  onChange: (l: ImagemLocal[]) => void;
  desabilitado?: boolean;
}) {
  const [erro, setErro] = useState<string | null>(null);
  const [lendo, setLendo] = useState(false);
  const [arrastando, setArrastando] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);

  async function adicionar(lista: FileList | File[]) {
    const arquivos = Array.from(lista);
    if (arquivos.length === 0) return;
    setErro(null);
    // Valida o original no navegador: se algo estiver errado, mostra o erro e não envia nada.
    if (arquivos.some((f) => !arquivoValido(f))) {
      setErro(MSG.arquivo);
      return;
    }
    const livres = MAX - imagens.length;
    if (livres <= 0) {
      setErro("Use no máximo 4 imagens (frames).");
      return;
    }
    setLendo(true);
    try {
      const novas = await Promise.all(arquivos.slice(0, livres).map(prepararImagem));
      onChange([...imagens, ...novas]);
      if (arquivos.length > livres) setErro("Use no máximo 4 imagens (frames). As demais foram ignoradas.");
    } catch {
      setErro(MSG.arquivo);
    } finally {
      setLendo(false);
      if (entrada.current) entrada.current.value = "";
    }
  }

  function remover(id: string) {
    const alvo = imagens.find((i) => i.id === id);
    if (alvo) URL.revokeObjectURL(alvo.previewUrl);
    onChange(imagens.filter((i) => i.id !== id));
  }

  return (
    <div>
      <label
        htmlFor="campo-imagens"
        onDragOver={(e) => {
          e.preventDefault();
          if (!desabilitado) setArrastando(true);
        }}
        onDragLeave={() => setArrastando(false)}
        onDrop={(e) => {
          e.preventDefault();
          setArrastando(false);
          if (!desabilitado) void adicionar(e.dataTransfer.files);
        }}
        className={`flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed p-4 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--c-foco)] ${
          arrastando ? "border-forte bg-cartao" : "border-borda bg-cartao"
        } ${desabilitado ? "opacity-60" : "hover:border-forte"}`}
      >
        <span className="font-medium">{lendo ? "Preparando a imagem..." : "Arraste ou escolha a imagem"}</span>
        <span className="text-sm text-apoio">JPG, PNG ou WebP, até 10 MB. Até 4 frames para vídeo.</span>
        <input
          ref={entrada}
          id="campo-imagens"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          disabled={desabilitado || lendo}
          className="sr-only"
          onChange={(e) => e.target.files && void adicionar(e.target.files)}
        />
      </label>

      <p className="mt-2 text-sm text-apoio">Não envie imagens com dados identificáveis de pacientes sem autorização.</p>

      {erro && <MensagemErro className="mt-2">{erro}</MensagemErro>}

      {imagens.length > 0 && (
        <ul className="mt-3 grid grid-cols-4 gap-2" aria-label="Imagens escolhidas">
          {imagens.map((img, i) => (
            <li key={img.id} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.previewUrl}
                alt={`Imagem ${i + 1} escolhida`}
                className="aspect-square w-full rounded-lg border border-borda object-cover"
              />
              <button
                type="button"
                onClick={() => remover(img.id)}
                disabled={desabilitado}
                aria-label={`Remover imagem ${i + 1}`}
                className="absolute -right-2 -top-2 flex h-11 w-11 items-center justify-center rounded-full bg-forte text-forte-texto"
              >
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

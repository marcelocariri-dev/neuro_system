// Textos da interface (seção 3.6) e mensagens de erro. Sem dependências: pode ir ao navegador.
export const MSG = {
  neuro: "Escolha um neuro: Dr. Pablo ou Dr. Bartolomeu.",
  arquivo: "Não foi possível ler a imagem. Envie JPG, PNG ou WebP de até 10 MB.",
  ia: "Não foi possível gerar a legenda agora. Tente de novo em instantes.",
  limite: "Muitas solicitações. Aguarde um minuto e tente de novo.",
  formato: "Escolha o formato: foto ou vídeo.",
  contexto: "O contexto pode ter no máximo 600 caracteres.",
  tamanho: "Tamanho inválido. Escolha curto, médio ou longo.",
  entrada: "Dados inválidos. Confira o que foi enviado e tente de novo.",
  naoAutorizado: "Sessão expirada. Entre novamente.",
  naoEncontrada: "Legenda não encontrada.",
} as const;

export const NOMES_NEURO = { pablo: "Dr. Pablo", bartolomeu: "Dr. Bartolomeu" } as const;
export const FORMATO_ROTULO = { foto: "foto", video: "vídeo" } as const;

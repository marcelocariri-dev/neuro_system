import { chamarModelo } from "./anthropic";
import { carregarConteudo } from "./conteudo";
import { estilosRecentes } from "./db";
import { gerarComRevisao, type ResultadoPipeline } from "./pipeline";
import { hashtagsCandidatas, montarPrompt, type EntradaPrompt } from "./montarPrompt";
import type { Ajuste } from "./schema";

// Só reescreve se ainda houver tempo dentro do maxDuration (120 s) das rotas.
const ORCAMENTO_MS = 60_000;

/** Carrega o material do neuro, monta o prompt em camadas, chama o modelo e revisa com o linter. */
export async function executarGeracao(
  entrada: EntradaPrompt,
  imagensBase64: string[],
  tipoAjuste?: Ajuste,
): Promise<ResultadoPipeline> {
  const inicio = Date.now();
  const estilos = await estilosRecentes(entrada.neuro, entrada.formato);
  const conteudo = await carregarConteudo(entrada.neuro, estilos);

  return gerarComRevisao(
    async (reescrita) => {
      const { system, userText } = montarPrompt({ ...entrada, reescrita }, conteudo);
      return chamarModelo({
        system,
        userText,
        imagensBase64,
      });
    },
    {
      ctx: {
        neuro: entrada.neuro,
        formato: entrada.formato,
        tamanho: entrada.tamanho,
        contexto: entrada.contexto,
        ajuste: tipoAjuste,
      },
      somenteHashtags: tipoAjuste === "hashtags_novas",
      podeReescrever: () => Date.now() - inicio < ORCAMENTO_MS,
      candidatas: hashtagsCandidatas(conteudo.hashtags),
    },
  );
}

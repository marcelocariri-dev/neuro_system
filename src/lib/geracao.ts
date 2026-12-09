import { chamarModelo } from "./anthropic";
import { carregarConteudo } from "./conteudo";
import { estilosRecentes } from "./db";
import { gerarComRevisao, type ResultadoPipeline } from "./pipeline";
import { hashtagsCandidatas, montarPrompt, type EntradaPrompt } from "./montarPrompt";
import type { Ajuste } from "./schema";

const ORCAMENTO_MS = 35_000;

/** Temperatura: 0,8 para gerar e "novo"; 0,5 para os demais ajustes. */
export function temperaturaDe(ajuste?: Ajuste): number {
  return ajuste === undefined || ajuste === "novo" ? 0.8 : 0.5;
}

/** Carrega o material do neuro, monta o prompt em camadas, chama o modelo e revisa com o linter. */
export async function executarGeracao(
  entrada: EntradaPrompt,
  imagensBase64: string[],
  tipoAjuste?: Ajuste,
): Promise<ResultadoPipeline> {
  const inicio = Date.now();
  const estilos = await estilosRecentes(entrada.neuro, entrada.formato);
  const conteudo = await carregarConteudo(entrada.neuro, estilos);
  const temperatura = temperaturaDe(tipoAjuste);

  return gerarComRevisao(
    async (reescrita) => {
      const { system, userText } = montarPrompt({ ...entrada, reescrita }, conteudo);
      return chamarModelo({
        system,
        userText,
        imagensBase64,
        temperature: reescrita ? 0.5 : temperatura,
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

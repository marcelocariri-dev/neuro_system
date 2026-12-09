import Anthropic from "@anthropic-ai/sdk";
import { MSG, saidaSchema, type Saida } from "./schema";

export const FERRAMENTA = {
  name: "entregar_legenda",
  description: "Entrega a legenda final, as 5 hashtags e os alertas.",
  input_schema: {
    type: "object" as const,
    properties: {
      analise_resumo: { type: "string", description: "Uma frase sobre o que a imagem mostra." },
      detalhe_usado: { type: "string", description: "O detalhe concreto da imagem que ancora a legenda." },
      legenda: { type: "string", description: "Texto final. Use \n\n entre parágrafos." },
      hashtags: {
        type: "array",
        minItems: 5,
        maxItems: 5,
        items: { type: "string", pattern: "^#[a-z0-9_]+$" },
      },
      alertas: {
        type: "array",
        items: {
          type: "object",
          properties: {
            tipo: {
              type: "string",
              enum: [
                "paciente_identificavel",
                "autorizacao_imagem",
                "promessa_resultado",
                "autopromocao",
                "dado_inventado",
                "outro",
              ],
            },
            mensagem: { type: "string" },
          },
          required: ["tipo", "mensagem"],
        },
      },
    },
    required: ["analise_resumo", "detalhe_usado", "legenda", "hashtags", "alertas"],
  },
};

export class ErroIA extends Error {
  constructor(causa?: string) {
    super(MSG.ia);
    this.name = "ErroIA";
    this.cause = causa;
  }
}

let cliente: Anthropic | null = null;
/** Criado de forma preguiçosa: o build não precisa de variáveis de ambiente. */
function obterCliente(): Anthropic {
  if (!cliente) {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new ErroIA("sem_chave");
    cliente = new Anthropic({ apiKey, maxRetries: 1, timeout: 50_000 });
  }
  return cliente;
}

export const modelo = () => process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export type ChamadaModelo = {
  system: string;
  userText: string;
  imagensBase64: string[];
};

// Os modelos 5.5 (Sonnet, Opus) recusam tool_choice forçado ("tool"/"any") e valores de temperature
// fora do padrão. Por isso: tool_choice "auto" + instrução explícita, sem temperature, e a saída é
// validada com zod; se o modelo não chamar a ferramenta, tentamos mais uma vez.
const INSTRUCAO_FERRAMENTA =
  "\n\nEntregue a resposta chamando a ferramenta entregar_legenda, uma única vez, sem texto fora dela.";

async function uma(c: ChamadaModelo): Promise<unknown> {
  const resp = await obterCliente().messages.create({
    model: modelo(),
    // O pensamento adaptativo (ligado por padrão) conta dentro de max_tokens: deixe folga.
    max_tokens: 8000,
    system: c.system,
    tools: [FERRAMENTA],
    tool_choice: { type: "auto", disable_parallel_tool_use: true },
    messages: [
      {
        role: "user",
        content: [
          ...c.imagensBase64.map((data) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: "image/jpeg" as const, data },
          })),
          { type: "text" as const, text: c.userText + INSTRUCAO_FERRAMENTA },
        ],
      },
    ],
  });
  if (resp.stop_reason === "refusal") throw new ErroIA("recusa");
  // Ler por tipo, nunca por posição: a resposta pode começar com blocos de pensamento.
  const bloco = resp.content.find((b) => b.type === "tool_use" && b.name === FERRAMENTA.name);
  return bloco && bloco.type === "tool_use" ? bloco.input : undefined;
}

/** Chama o modelo e valida a saída com zod; tenta mais uma vez se a ferramenta não vier ou vier inválida. */
export async function chamarModelo(c: ChamadaModelo): Promise<Saida> {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    let bruto: unknown;
    try {
      bruto = await uma(c);
    } catch (e) {
      if (e instanceof ErroIA) throw e;
      const status = (e as { status?: number })?.status;
      // Nunca registrar conteúdo: só tipo e código do erro.
      console.error("anthropic_erro", (e as Error)?.name, status ?? "");
      throw new ErroIA(`status_${status ?? "?"}`);
    }
    const r = saidaSchema.safeParse(bruto);
    if (r.success) return r.data;
    console.error("anthropic_saida_invalida", tentativa + 1);
  }
  throw new ErroIA("saida_invalida");
}

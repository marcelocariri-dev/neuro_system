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
    cliente = new Anthropic({ apiKey, maxRetries: 1, timeout: 45_000 });
  }
  return cliente;
}

export const modelo = () => process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export type ChamadaModelo = {
  system: string;
  userText: string;
  imagensBase64: string[];
  temperature: number;
};

async function uma(c: ChamadaModelo, comTemperatura: boolean): Promise<unknown> {
  const resp = await obterCliente().messages.create({
    model: modelo(),
    max_tokens: 2048,
    ...(comTemperatura ? { temperature: c.temperature } : {}),
    system: c.system,
    tools: [FERRAMENTA],
    tool_choice: { type: "tool", name: FERRAMENTA.name },
    messages: [
      {
        role: "user",
        content: [
          ...c.imagensBase64.map((data) => ({
            type: "image" as const,
            source: { type: "base64" as const, media_type: "image/jpeg" as const, data },
          })),
          { type: "text" as const, text: c.userText },
        ],
      },
    ],
  });
  const bloco = resp.content.find((b) => b.type === "tool_use");
  return bloco && bloco.type === "tool_use" ? bloco.input : undefined;
}

/** Chama o modelo com tool use forçado e valida a saída com zod; tenta mais uma vez se a saída for inválida. */
export async function chamarModelo(c: ChamadaModelo): Promise<Saida> {
  let comTemperatura = true;
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    let bruto: unknown;
    try {
      bruto = await uma(c, comTemperatura);
    } catch (e) {
      const status = (e as { status?: number })?.status;
      const msg = String((e as { message?: string })?.message ?? "");
      if (comTemperatura && status === 400 && /temperature/i.test(msg)) {
        // Alguns modelos não aceitam temperature: repete sem ela.
        comTemperatura = false;
        tentativa--;
        continue;
      }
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

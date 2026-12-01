import {
  GatewayError,
  PaymentRequiredError,
  RateLimitError,
  streamResponse,
} from "@lovable.dev/ai-gateway";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCategory, type Category } from "@/lib/ecostation";

export type AiProvider = "external-yolo" | "lovable-vision" | "none";
export type AiStatus = { configured: boolean; online: boolean; provider: AiProvider };
export type Classification =
  | { ok: true; category: Category; material: string; confidence: number }
  | { ok: false; reason: string };


function externalBaseUrl(): string | null {
  const url = process.env["ECOSTATION_AI_URL"];
  return url ? url.replace(/\/+$/, "") : null;
}

function externalHeaders(): Record<string, string> {
  const h: Record<string, string> = { "content-type": "application/json" };
  const key = process.env["ECOSTATION_AI_KEY"];
  if (key) h["authorization"] = `Bearer ${key}`;
  return h;
}

export function parseVisionJsonPayload(rawText: string): Classification {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: {
    detected?: unknown;
    category?: unknown;
    label?: unknown;
    confidence?: unknown;
    reason?: unknown;
  };
  try {
    parsed = JSON.parse(cleaned) as typeof parsed;
  } catch {
    return { ok: false, reason: "Resposta do modelo de visão em formato inválido." };
  }

  if (parsed.detected === false) {
    const msg =
      typeof parsed.reason === "string" && parsed.reason.trim()
        ? parsed.reason.trim()
        : "Nenhum resíduo identificável foi detectado na imagem. Aproxime o item da câmera.";
    return { ok: false, reason: msg };
  }

  const category = normalizeCategory(parsed.category);
  const confidence = Number(parsed.confidence);
  if (!category || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return { ok: false, reason: "Classificação retornada fora do padrão esperado." };
  }
  if (confidence < 0.35) {
    return {
      ok: false,
      reason: "Confiança insuficiente na leitura. Melhore a iluminação ou aproxime o resíduo.",
    };
  }

  const material =
    typeof parsed.label === "string" && parsed.label.trim()
      ? parsed.label.trim().slice(0, 120)
      : category;

  return { ok: true, category, material, confidence };
}

async function classifyWithExternalService(
  url: string,
  images: string[],
): Promise<Classification> {
  try {
    const res = await fetch(`${url}/classify`, {
      method: "POST",
      headers: externalHeaders(),
      body: JSON.stringify({ images }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) {
      return { ok: false, reason: `Serviço de IA respondeu com erro (${res.status}).` };
    }
    const body = (await res.json()) as {
      category?: unknown;
      label?: unknown;
      confidence?: unknown;
    };
    const category = normalizeCategory(body.category);
    const confidence = Number(body.confidence);
    if (!category || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
      return { ok: false, reason: "Resposta do serviço de IA em formato inesperado." };
    }
    const material =
      typeof body.label === "string" && body.label.trim()
        ? body.label.trim().slice(0, 120)
        : category;
    return { ok: true, category, material, confidence };
  } catch {
    return { ok: false, reason: "Não foi possível contactar o serviço externo de IA." };
  }
}

const VISION_INSTRUCTIONS = [
  "Você é o motor de visão computacional do totem inteligente EcoStation AI.",
  "Analise as imagens capturadas pela câmera do totem e identifique o resíduo apresentado para descarte.",
  "Classifique em UMA das 6 categorias válidas do sistema:",
  '- "plastico": garrafas PET, embalagens plásticas, copos descartáveis, tampas, sacolas, potes plásticos.',
  '- "metal": latas de alumínio, latas de aço, tampas metálicas, embalagens de aerossol vazias.',
  '- "vidro": garrafas de vidro, potes de conserva, frascos de vidro.',
  '- "papel": papelão, folhas de papel, caixas, jornais, revistas, embalagens cartonadas limpas.',
  '- "organico": restos de alimentos, cascas de frutas/legumes, borra de café, folhas.',
  '- "outros": rejeitos não recicláveis, isopor sujo, embalagens metalizadas mistas, pilhas, eletrônicos.',
  'Em "label", dê o nome específico do item em português (ex: Garrafa PET transparente).',
  'Em "confidence", informe de 0 a 1 o quanto a leitura é segura; não superestime imagens escuras ou ambíguas.',
  'Se não houver resíduo visível (apenas parede, fundo vazio ou rosto), use "detected": false, "confidence": 0 e explique em "reason" o que a pessoa deve fazer. Caso contrário, deixe "reason" vazio.',
].join("\n");

async function classifyWithLovableGateway(images: string[]): Promise<Classification> {
  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: VISION_INSTRUCTIONS,
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: `Analise ${images.length === 1 ? "esta captura" : `estas ${images.length} capturas sequenciais`} do totem e classifique o resíduo.`,
            },
            ...images.map((image_url) => ({ type: "input_image" as const, image_url })),
          ],
        },
      ],
      text: {
        format: {
          type: "json_schema",
          name: "classificacao_residuo",
          strict: true,
          schema: {
            type: "object",
            additionalProperties: false,
            required: ["detected", "category", "label", "confidence", "reason"],
            properties: {
              detected: { type: "boolean" },
              category: {
                type: "string",
                enum: ["plastico", "metal", "vidro", "papel", "organico", "outros"],
              },
              label: { type: "string" },
              confidence: { type: "number" },
              reason: { type: "string" },
            },
          },
        },
      },
    });

    let content = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") content += event.delta;
    }
    if (!content.trim()) {
      return { ok: false, reason: "A IA não retornou conteúdo de classificação." };
    }
    return parseVisionJsonPayload(content);
  } catch (error) {
    if (error instanceof RateLimitError) {
      return { ok: false, reason: "Limite de requisições da IA atingido. Tente novamente em instantes." };
    }
    if (error instanceof PaymentRequiredError) {
      return { ok: false, reason: "Créditos de IA indisponíveis no workspace Lovable." };
    }
    if (error instanceof GatewayError) {
      console.error("Lovable AI vision failed", error.toJSON());
      return { ok: false, reason: "A visão computacional não conseguiu analisar a imagem. Tente novamente." };
    }
    console.error(error);
    return { ok: false, reason: "Falha ao processar a classificação da imagem." };
  }
}

export const getAiStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<AiStatus> => {
    const extUrl = externalBaseUrl();
    if (extUrl) {
      try {
        const res = await fetch(`${extUrl}/health`, {
          headers: externalHeaders(),
          signal: AbortSignal.timeout(4000),
        });
        return { configured: true, online: res.ok, provider: "external-yolo" };
      } catch {
        return { configured: true, online: false, provider: "external-yolo" };
      }
    }

    const ready = Boolean(process.env["LOVABLE_API_KEY"]);
    return ready
      ? { configured: true, online: true, provider: "lovable-vision" }
      : { configured: false, online: false, provider: "none" };
  });

export const classifyWaste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { images: string[] }) => {
    if (!Array.isArray(input.images) || input.images.length < 1 || input.images.length > 4) {
      throw new Error("Envie entre 1 e 4 imagens para classificação.");
    }
    for (const img of input.images) {
      if (typeof img !== "string" || !img.startsWith("data:image/") || img.length > 2_500_000) {
        throw new Error("Imagem inválida ou acima do limite permitido.");
      }
    }
    return input;
  })
  .handler(async ({ data }): Promise<Classification> => {
    const extUrl = externalBaseUrl();
    if (extUrl) {
      return classifyWithExternalService(extUrl, data.images);
    }

    return classifyWithLovableGateway(data.images);
  });

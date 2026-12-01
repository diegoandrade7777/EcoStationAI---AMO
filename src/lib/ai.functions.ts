import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCategory, type Category } from "@/lib/ecostation";

export type AiProvider = "external-yolo" | "lovable-vision" | "none";
export type AiStatus = { configured: boolean; online: boolean; provider: AiProvider };
export type Classification =
  | { ok: true; category: Category; material: string; confidence: number }
  | { ok: false; reason: string };

const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const LOVABLE_VISION_MODEL = "google/gemini-2.5-flash";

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

function lovableApiKey(): string | null {
  const key = process.env["LOVABLE_API_KEY"];
  return key && key.trim().length > 0 ? key.trim() : null;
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

async function classifyWithLovableGateway(
  apiKey: string,
  images: string[],
): Promise<Classification> {
  const systemPrompt = [
    "Você é o motor de visão computacional do totem inteligente EcoStation AI.",
    "Analise as imagens capturadas da câmera do totem e identifique o resíduo apresentado para descarte.",
    "Classifique obrigatoriamente em UMA das 6 categorias válidas do sistema:",
    '- "plastico": garrafas PET, embalagens plásticas, copos descartáveis, tampas, sacolas, potes plásticos.',
    '- "metal": latas de alumínio, latas de aço, tampas metálicas, embalagens de aerossol vazias.',
    '- "vidro": garrafas de vidro, potes de conserva, frascos de vidro.',
    '- "papel": papelão, folhas de papel, caixas, jornais, revistas, embalagens cartonadas limpas.',
    '- "organico": restos de alimentos, cascas de frutas/legumes, borra de café, folhas.',
    '- "outros": rejeitos não recicláveis, isopor sujo, embalagens metalizadas mistas, pilhas, eletrônicos.',
    "Responda EXCLUSIVAMENTE com um objeto JSON válido (sem markdown) no formato:",
    '{"detected": true, "category": "plastico|metal|vidro|papel|organico|outros", "label": "Nome específico do item em português (ex: Garrafa PET transparente)", "confidence": 0.94}',
    "Se não houver nenhum resíduo visível na imagem (apenas parede, fundo vazio ou rosto), responda:",
    '{"detected": false, "reason": "Nenhum resíduo visível na câmera. Posicione o item diante da lente."}',
  ].join("\n");

  const userContent: Array<
    | { type: "text"; text: string }
    | { type: "image_url"; image_url: { url: string } }
  > = [
    {
      type: "text",
      text: `Analise ${images.length === 1 ? "esta captura" : `estas ${images.length} capturas sequenciais`} do totem e classifique o resíduo.`,
    },
    ...images.map((url) => ({
      type: "image_url" as const,
      image_url: { url },
    })),
  ];

  try {
    const res = await fetch(LOVABLE_GATEWAY_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: LOVABLE_VISION_MODEL,
        temperature: 0.1,
        max_tokens: 220,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userContent },
        ],
      }),
      signal: AbortSignal.timeout(30000),
    });

    if (!res.ok) {
      if (res.status === 429) {
        return { ok: false, reason: "Limite de requisições da IA atingido. Tente novamente em instantes." };
      }
      if (res.status === 402) {
        return { ok: false, reason: "Créditos de IA indisponíveis no workspace Lovable." };
      }
      return { ok: false, reason: `Gateway de IA respondeu com erro (${res.status}).` };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = data.choices?.[0]?.message?.content;
    if (!content || typeof content !== "string") {
      return { ok: false, reason: "A IA não retornou conteúdo de classificação." };
    }

    return parseVisionJsonPayload(content);
  } catch {
    return { ok: false, reason: "Falha de comunicação com o gateway de visão da IA." };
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

    const apiKey = lovableApiKey();
    if (apiKey) {
      return { configured: true, online: true, provider: "lovable-vision" };
    }

    return { configured: false, online: false, provider: "none" };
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

    const apiKey = lovableApiKey();
    if (apiKey) {
      return classifyWithLovableGateway(apiKey, data.images);
    }

    return {
      ok: false,
      reason: "Serviço de IA não configurado (defina LOVABLE_API_KEY ou ECOSTATION_AI_URL).",
    };
  });

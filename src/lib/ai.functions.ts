import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCategory, type Category } from "@/lib/ecostation";

export type AiStatus = { configured: boolean; online: boolean };
export type Classification =
  | { ok: true; category: Category; material: string; confidence: number }
  | { ok: false; reason: string };

const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";
const GEMINI_API_URL =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

const WASHABLE_CATEGORIES: ReadonlySet<Category> = new Set([
  "plastico",
  "metal",
  "vidro",
  "papel",
]);

const SYSTEM_PROMPT = [
  "Você é o motor de visão computacional rápido do totem EcoStation AI.",
  "Identifique o resíduo na imagem e avalie o nível real de contaminação/sujeira (dirty_score de 0 a 10).",
  "Categorias base válidas (base_category):",
  '- "plastico": garrafas PET, embalagens plásticas, copos, tampas, potes.',
  '- "metal": latas de alumínio, latas de aço, tampas metálicas.',
  '- "vidro": garrafas de vidro, potes de conserva, frascos.',
  '- "papel": papelão, folhas de papel, caixas, jornais, revistas.',
  '- "organico": restos de alimentos, cascas de frutas/legumes, borra de café, folhas.',
  '- "outros": rejeitos não recicláveis, isopor sujo, embalagens metalizadas mistas, pilhas, eletrônicos.',
  "Escala obrigatória para dirty_score (0 a 10):",
  "- 0 a 2: item limpo, seco, ou garrafa PET de água com gotículas/condensação transparente (NÃO é sujo).",
  "- 3 a 7: rótulo úmido, amassado ou dúvida sem sujeira evidente (NÃO classificar como sujo).",
  "- 8 a 10: APENAS quando houver evidência visual clara e forte de sujeira (restos de comida, gordura, molho, líquido escuro/colorido como refrigerante/café/suco, ou lama).",
  "Responda EXCLUSIVAMENTE com JSON válido:",
  '{"detected": true, "base_category": "plastico|metal|vidro|papel|organico|outros", "dirty_score": 1, "label": "Nome específico do item em português", "confidence": 0.95}',
  "Se não houver resíduo visível na imagem, responda:",
  '{"detected": false, "reason": "Nenhum resíduo visível na câmera. Posicione o item diante da lente."}',
].join("\n");

function externalUrl() {
  const url = process.env["ECOSTATION_AI_URL"];
  return url ? url.replace(/\/+$/, "") : null;
}

function externalHeaders() {
  const h: Record<string, string> = { "content-type": "application/json" };
  const key = process.env["ECOSTATION_AI_KEY"];
  if (key) h["authorization"] = `Bearer ${key}`;
  return h;
}

function parseJsonResult(rawText: string): Classification {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: {
    detected?: unknown;
    base_category?: unknown;
    category?: unknown;
    dirty_score?: unknown;
    label?: unknown;
    confidence?: unknown;
    reason?: unknown;
  };
  try {
    parsed = JSON.parse(cleaned) as typeof parsed;
  } catch {
    return { ok: false, reason: "Resposta do serviço de IA em formato inesperado." };
  }

  if (parsed.detected === false) {
    return {
      ok: false,
      reason:
        typeof parsed.reason === "string" && parsed.reason.trim()
          ? parsed.reason.trim()
          : "Nenhum resíduo visível na câmera. Posicione o item diante da lente.",
    };
  }

  const baseCategory = normalizeCategory(parsed.base_category ?? parsed.category);
  const confidence = Number(parsed.confidence);
  if (!baseCategory || !Number.isFinite(confidence) || confidence < 0 || confidence > 1) {
    return { ok: false, reason: "Resposta do serviço de IA em formato inesperado." };
  }

  const rawDirty = Number(parsed.dirty_score);
  const dirtyScore = Number.isFinite(rawDirty) ? Math.max(0, Math.min(10, rawDirty)) : 0;
  const isDirtyRecyclable = WASHABLE_CATEGORIES.has(baseCategory) && dirtyScore >= 8;
  const category: Category = isDirtyRecyclable ? "reciclavel_sujo" : baseCategory;

  const baseLabel =
    typeof parsed.label === "string" && parsed.label.trim()
      ? parsed.label.trim().slice(0, 110)
      : baseCategory;
  const material =
    isDirtyRecyclable && !/suj[oa]/i.test(baseLabel) ? `${baseLabel} (sujo)` : baseLabel;

  return { ok: true, category, material, confidence };
}

async function classifyWithGeminiFast(
  geminiKey: string,
  images: string[],
): Promise<Classification> {
  const parts = images
    .map((url) => /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(url))
    .filter((m): m is RegExpExecArray => !!m && !!m[1] && !!m[2])
    .map((m) => ({ inlineData: { mimeType: m[1]!, data: m[2]! } }));

  if (parts.length === 0) {
    return { ok: false, reason: "Formato de imagem inválido." };
  }

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [
      {
        role: "user",
        parts: [{ text: "Classifique o resíduo e avalie o dirty_score." }, ...parts],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 160,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 0 },
    },
  });

  let lastError = "Falha de conexão com a API Gemini.";

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const res = await fetch(GEMINI_API_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": geminiKey,
        },
        body,
        signal: AbortSignal.timeout(12000),
      });

      if (res.status === 429) {
        return {
          ok: false,
          reason: "Limite gratuito por minuto da API Gemini atingido. Aguarde 10 segundos.",
        };
      }
      if (res.status === 400 || res.status === 403) {
        return { ok: false, reason: "Chave GEMINI_API_KEY inválida ou bloqueada." };
      }
      if (!res.ok) {
        lastError = `API Gemini respondeu com status ${res.status}.`;
        if (attempt < 2 && res.status >= 500) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        return { ok: false, reason: lastError };
      }

      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      return parseJsonResult(text);
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "TimeoutError";
      lastError = isTimeout
        ? "Tempo limite excedido ao aguardar a API Gemini. Tente novamente."
        : "Falha temporária de conexão com a API Gemini.";
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 400));
        continue;
      }
    }
  }

  return { ok: false, reason: lastError };
}

export const getAiStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<AiStatus> => {
    const ext = externalUrl();
    if (ext) {
      try {
        const res = await fetch(`${ext}/health`, {
          headers: externalHeaders(),
          signal: AbortSignal.timeout(4000),
        });
        return { configured: true, online: res.ok };
      } catch {
        return { configured: true, online: false };
      }
    }
    if (process.env["GEMINI_API_KEY"] || process.env["LOVABLE_API_KEY"]) {
      return { configured: true, online: true };
    }
    return { configured: false, online: false };
  });

export const classifyWaste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { images: string[] }) => {
    if (!Array.isArray(input.images) || input.images.length < 1 || input.images.length > 4)
      throw new Error("São necessárias entre 1 e 4 imagens");
    for (const img of input.images) {
      if (typeof img !== "string" || !img.startsWith("data:image/") || img.length > 2_500_000)
        throw new Error("Imagem inválida");
    }
    return input;
  })
  .handler(async ({ data }): Promise<Classification> => {
    const ext = externalUrl();
    if (ext) {
      try {
        const res = await fetch(`${ext}/classify`, {
          method: "POST",
          headers: externalHeaders(),
          body: JSON.stringify({ images: data.images }),
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok)
          return { ok: false, reason: `Serviço de IA respondeu com erro (${res.status}).` };
        const body = (await res.json()) as {
          category?: unknown;
          label?: unknown;
          confidence?: unknown;
        };
        const category = normalizeCategory(body.category);
        const confidence = Number(body.confidence);
        if (!category || !Number.isFinite(confidence) || confidence < 0 || confidence > 1)
          return { ok: false, reason: "Resposta do serviço de IA em formato inesperado." };
        const material =
          typeof body.label === "string" && body.label.trim()
            ? body.label.trim().slice(0, 120)
            : category;
        return { ok: true, category, material, confidence };
      } catch {
        return { ok: false, reason: "Não foi possível contactar o serviço de IA." };
      }
    }

    const geminiKey = process.env["GEMINI_API_KEY"]?.trim();
    if (geminiKey) {
      return classifyWithGeminiFast(geminiKey, data.images);
    }

    const lovableKey = process.env["LOVABLE_API_KEY"]?.trim();
    if (lovableKey) {
      try {
        const res = await fetch(LOVABLE_GATEWAY_URL, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${lovableKey}`,
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            temperature: 0.1,
            max_tokens: 160,
            messages: [
              { role: "system", content: SYSTEM_PROMPT },
              {
                role: "user",
                content: [
                  { type: "text", text: "Classifique o resíduo e avalie o dirty_score." },
                  ...data.images.map((url) => ({
                    type: "image_url" as const,
                    image_url: { url },
                  })),
                ],
              },
            ],
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok)
          return { ok: false, reason: `Gateway de IA respondeu com erro (${res.status}).` };
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        return parseJsonResult(json.choices?.[0]?.message?.content ?? "");
      } catch {
        return { ok: false, reason: "Não foi possível contactar o serviço de IA." };
      }
    }

    return { ok: false, reason: "Serviço de IA não configurado." };
  });

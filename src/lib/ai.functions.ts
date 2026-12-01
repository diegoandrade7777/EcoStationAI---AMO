import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCategory, type Category } from "@/lib/ecostation";

export type AiStatus = { configured: boolean; online: boolean };
export type Classification =
  | { ok: true; category: Category; material: string; confidence: number }
  | { ok: false; reason: string };

const GEMINI_MODELS = [
  "gemini-3.8-flash",
  "gemini-3-flash",
  "gemini-3-flash-preview",
] as const;

let cachedWorkingModel: string | null = null;

const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

const WASHABLE_CATEGORIES: ReadonlySet<Category> = new Set([
  "plastico",
  "metal",
  "vidro",
  "papel",
]);

const SYSTEM_PROMPT = [
  "Você é o motor de visão computacional do totem EcoStation AI.",
  "Analise a imagem capturada e identifique o resíduo apresentado para descarte.",
  "Avalie também o nível real de sujeira/contaminação (dirty_score de 0 a 10).",
  "Categorias base válidas (base_category): plastico, metal, vidro, papel, organico, outros.",
  "Regras de dirty_score (0 a 10):",
  "- 0 a 2: item limpo, seco, ou garrafa PET de água com gotículas/condensação transparente (NÃO é sujo).",
  "- 3 a 7: umidade leve, rótulo úmido ou dúvida sem sujeira evidente (NÃO classificar como sujo).",
  "- 8 a 10: APENAS quando houver evidência visual clara e forte de sujeira (restos de comida, gordura, molho, líquido escuro/colorido como refrigerante/café/suco, ou lama).",
  "Responda SEMPRE com um único objeto JSON válido, sem texto fora do JSON:",
  '{"detected": true, "base_category": "plastico", "dirty_score": 1, "label": "Garrafa PET", "confidence": 0.92}',
  "Se não houver nenhum resíduo visível na imagem (apenas pessoa, cadeira, parede ou fundo), responda:",
  '{"detected": false, "reason": "Nenhum resíduo visível na câmera. Posicione o item diante da lente."}',
].join("\n");

function cleanSecret(raw: string | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^["']+|["']+$/g, "").trim();
  return cleaned.length > 0 ? cleaned : null;
}

function externalUrl() {
  const url = cleanSecret(process.env["ECOSTATION_AI_URL"]);
  return url ? url.replace(/\/+$/, "") : null;
}

function externalHeaders() {
  const h: Record<string, string> = { "content-type": "application/json" };
  const key = cleanSecret(process.env["ECOSTATION_AI_KEY"]);
  if (key) h["authorization"] = `Bearer ${key}`;
  return h;
}

function extractJsonCandidate(rawText: string): string {
  const withoutFences = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const firstBrace = withoutFences.indexOf("{");
  const lastBrace = withoutFences.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    return withoutFences.slice(firstBrace, lastBrace + 1);
  }
  return withoutFences;
}

function parseJsonResult(rawText: string): Classification {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, reason: "A IA retornou resposta vazia. Tente escanear novamente." };
  }

  const candidate = extractJsonCandidate(trimmed);
  let parsed: Record<string, unknown> | null = null;

  try {
    const obj = JSON.parse(candidate) as unknown;
    if (obj && typeof obj === "object" && !Array.isArray(obj)) {
      parsed = obj as Record<string, unknown>;
    }
  } catch {
    parsed = null;
  }

  if (!parsed) {
    const lower = trimmed.toLowerCase();
    for (const guess of ["plastico", "metal", "vidro", "papel", "organico", "outros"]) {
      const norm = normalizeCategory(guess);
      if (norm && lower.includes(guess)) {
        return {
          ok: true,
          category: norm,
          material: trimmed.slice(0, 80),
          confidence: 0.75,
        };
      }
    }
    return {
      ok: false,
      reason: `Formato inesperado da IA: ${trimmed.slice(0, 120)}`,
    };
  }

  if (parsed["detected"] === false) {
    const reasonText =
      typeof parsed["reason"] === "string" && parsed["reason"].trim()
        ? parsed["reason"].trim()
        : "Nenhum resíduo visível na câmera. Posicione o item diante da lente.";
    return { ok: false, reason: reasonText };
  }

  const rawCat =
    parsed["base_category"] ??
    parsed["category"] ??
    parsed["type"] ??
    parsed["material_category"] ??
    parsed["label"];
  const baseCategory = normalizeCategory(rawCat) ?? "outros";

  const rawConf = Number(parsed["confidence"] ?? 0.88);
  const confidence =
    Number.isFinite(rawConf) && rawConf >= 0 && rawConf <= 1 ? rawConf : 0.88;

  const rawDirty = Number(parsed["dirty_score"] ?? parsed["dirt_score"] ?? 0);
  const dirtyScore = Number.isFinite(rawDirty) ? Math.max(0, Math.min(10, rawDirty)) : 0;
  const isDirtyRecyclable = WASHABLE_CATEGORIES.has(baseCategory) && dirtyScore >= 8;
  const category: Category = isDirtyRecyclable ? "reciclavel_sujo" : baseCategory;

  const rawLabel =
    typeof parsed["label"] === "string" && parsed["label"].trim()
      ? parsed["label"].trim()
      : typeof parsed["material"] === "string" && parsed["material"].trim()
        ? parsed["material"].trim()
        : typeof parsed["item"] === "string" && parsed["item"].trim()
          ? parsed["item"].trim()
          : baseCategory;

  const cleanLabel = rawLabel.slice(0, 110);
  const material =
    isDirtyRecyclable && !/suj[oa]/i.test(cleanLabel) ? `${cleanLabel} (sujo)` : cleanLabel;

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

  const modelsToTry = cachedWorkingModel
    ? [cachedWorkingModel, ...GEMINI_MODELS.filter((m) => m !== cachedWorkingModel)]
    : [...GEMINI_MODELS];

  let lastError = "Falha de conexão com a API Gemini.";

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": geminiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
          contents: [
            {
              role: "user",
              parts: [{ text: "Classifique o resíduo e avalie o dirty_score." }, ...parts],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 220,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(12000),
      });

      const raw = await res.text();
      if (!res.ok) {
        let apiMsg = "";
        try {
          const errJson = JSON.parse(raw) as { error?: { message?: string } };
          apiMsg = errJson.error?.message ?? "";
        } catch {
          apiMsg = raw.slice(0, 120);
        }

        if (res.status === 400 || res.status === 403) {
          return {
            ok: false,
            reason: `Chave GEMINI_API_KEY recusada (${res.status}): ${apiMsg || "verifique a chave nas Secrets."}`,
          };
        }
        if (res.status === 404) {
          lastError = `Modelo ${model} indisponível (404).`;
          continue;
        }
        if (res.status === 429) {
          lastError = "Limite gratuito por minuto atingido (429). Aguarde 10 segundos.";
          continue;
        }
        lastError = `Erro ${res.status} (${model}): ${apiMsg || "falha na resposta."}`;
        continue;
      }

      cachedWorkingModel = model;
      const json = JSON.parse(raw) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      return parseJsonResult(text);
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "TimeoutError";
      lastError = isTimeout
        ? `Tempo limite excedido (${model}). Tente novamente.`
        : `Falha de rede ao acessar ${model}: ${err instanceof Error ? err.message : "erro desconhecido"}`;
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
    if (cleanSecret(process.env["GEMINI_API_KEY"]) || cleanSecret(process.env["LOVABLE_API_KEY"])) {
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

    const geminiKey = cleanSecret(process.env["GEMINI_API_KEY"]);
    if (geminiKey) {
      return classifyWithGeminiFast(geminiKey, data.images);
    }

    const lovableKey = cleanSecret(process.env["LOVABLE_API_KEY"]);
    if (lovableKey) {
      try {
        const res = await fetch(LOVABLE_GATEWAY_URL, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${lovableKey}`,
          },
          body: JSON.stringify({
            model: "google/gemini-3.8-flash",
            temperature: 0.1,
            max_tokens: 220,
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

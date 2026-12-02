import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCategory, type Category } from "@/lib/ecostation";

export type AiStatus = { configured: boolean; online: boolean };
export type Classification =
  | {
      ok: true;
      category: Category;
      material: string;
      confidence: number;
      reasoning?: string;
    }
  | { ok: false; reason: string };

const DIRECT_GEMINI_MODELS = [
  "gemini-3-flash-preview",
  "gemini-2.5-flash",
] as const;

const GATEWAY_GEMINI_MODELS = [
  "google/gemini-3.8-flash",
  "google/gemini-3-flash-preview",
] as const;

let cachedDirectModel: string | null = null;

const LOVABLE_GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

const WASHABLE_CATEGORIES: ReadonlySet<Category> = new Set([
  "plastico",
  "metal",
  "vidro",
  "papel",
]);

const SYSTEM_PROMPT = [
  "Você é o motor de visão computacional da lixeira inteligente EcoStation AI.",
  "Analise a imagem aplicando RIGOROSAMENTE estas 4 regras:",
  "1. FILTRO ANTI-PESSOA: Se houver apenas uma pessoa, rosto, mão vazia, cadeira ou fundo sem nenhum objeto/resíduo apresentado para descarte, retorne objectDetected = false.",
  "2. CATEGORIA BASE (materialCategory): classifique o item em UMA das opções exatas: plastico, metal, vidro, papel, organico ou outros.",
  "   - organico: casca de banana, restos de alimentos, cascas de frutas/legumes, borra de café, folhas (NUNCA vai para reciclável sujo).",
  "   - plastico: garrafas PET, embalagens plásticas, potes, copos, tampas.",
  "   - metal: latas de alumínio, latas de aço, tampas metálicas.",
  "   - vidro: garrafas de vidro, potes de conserva, frascos.",
  "   - papel: folhas de papel, papelão, caixas, jornais, revistas.",
  "   - outros: rejeitos não recicláveis, isopor sujo, pilhas, eletrônicos ou saco de lixo fechado.",
  "3. PROTOCOLO CONTAMINAÇÃO ZERO (isClean e dirty_score de 0 a 10):",
  "   - Para itens recicláveis (plastico, metal, vidro, papel): marque isClean = true (dirty_score 0 a 3) quando o material estiver limpo/seco ou for garrafa PET apenas com gotículas transparentes de água.",
  "   - Marque isClean = false (dirty_score 8 a 10) quando houver óleo (ex.: garrafa de óleo suja), restos de comida, gordura, molho, líquido escuro/colorido (café, refrigerante, suco) ou sujeira evidente — encaminhando ao Hub Lava & Seca.",
  "4. SACO FECHADO: Se for um saco plástico fechado/opaco impedindo ver o interior, marque isClosedBag = true e materialCategory = outros.",
  "Responda EXCLUSIVAMENTE com um objeto JSON válido.",
].join("\n");

const GEMINI_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    objectDetected: { type: "BOOLEAN" },
    item: { type: "STRING" },
    materialCategory: {
      type: "STRING",
      enum: ["plastico", "metal", "vidro", "papel", "organico", "outros"],
    },
    isClean: { type: "BOOLEAN" },
    isClosedBag: { type: "BOOLEAN" },
    dirty_score: { type: "NUMBER" },
    confidence: { type: "NUMBER" },
    reasoning: { type: "STRING" },
  },
  required: [
    "objectDetected",
    "item",
    "materialCategory",
    "isClean",
    "isClosedBag",
    "dirty_score",
    "confidence",
    "reasoning",
  ],
} as const;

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

function extractBalancedJson(rawText: string): string | null {
  const noFences = rawText
    .replace(/```(?:json)?/gi, "")
    .replace(/```/g, "")
    .trim();

  const start = noFences.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < noFences.length; i++) {
    const ch = noFences[i]!;
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (!inString) {
      if (ch === "{") depth++;
      else if (ch === "}") {
        depth--;
        if (depth === 0) return noFences.slice(start, i + 1);
      }
    }
  }

  const lastBrace = noFences.lastIndexOf("}");
  return lastBrace > start ? noFences.slice(start, lastBrace + 1) : null;
}

function inferCategoryFromText(text: string): Category | null {
  const lower = text.toLowerCase();
  if (/\b(banana|casca|organico|orgânico|fruta|comida|alimento|borra|resto)\b/.test(lower))
    return "organico";
  if (/\b(lata|aluminio|alumínio|aco|aço|metal|ferro|cobre)\b/.test(lower)) return "metal";
  if (/\b(pet|plastico|plástico|garrafa|copo|embalagem|pote|canudo)\b/.test(lower))
    return "plastico";
  if (/\b(vidro|conserva|frasco)\b/.test(lower)) return "vidro";
  if (/\b(papel|papelao|papelão|caixa|jornal|revista|folha)\b/.test(lower)) return "papel";
  if (/\b(outros|rejeito|isopor|pilha|eletronico|eletrônico|saco)\b/.test(lower)) return "outros";
  return null;
}

function parseVisionPayload(rawText: string): Classification {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { ok: false, reason: "A IA retornou resposta vazia. Tente escanear novamente." };
  }

  const jsonSlice = extractBalancedJson(trimmed);
  if (!jsonSlice) {
    return {
      ok: false,
      reason: `Resposta inesperada da IA: ${trimmed.slice(0, 120)}`,
    };
  }

  let parsed: Record<string, unknown>;
  try {
    const obj = JSON.parse(jsonSlice) as unknown;
    if (!obj || typeof obj !== "object" || Array.isArray(obj)) {
      return { ok: false, reason: "Resposta da IA em formato inválido." };
    }
    parsed = obj as Record<string, unknown>;
  } catch {
    return {
      ok: false,
      reason: `Falha ao ler JSON da IA: ${jsonSlice.slice(0, 120)}`,
    };
  }

  const detected = parsed["objectDetected"] ?? parsed["detected"];
  if (detected === false) {
    const msg =
      typeof parsed["reasoning"] === "string" && parsed["reasoning"].trim()
        ? parsed["reasoning"].trim()
        : typeof parsed["reason"] === "string" && parsed["reason"].trim()
          ? parsed["reason"].trim()
          : "Nenhum resíduo visível na câmera. Aproxime uma embalagem ou item da lente.";
    return { ok: false, reason: msg };
  }

  const itemName =
    typeof parsed["item"] === "string" && parsed["item"].trim()
      ? parsed["item"].trim()
      : typeof parsed["label"] === "string" && parsed["label"].trim()
        ? parsed["label"].trim()
        : typeof parsed["material"] === "string" && parsed["material"].trim()
          ? parsed["material"].trim()
          : "";

  const reasoning =
    typeof parsed["reasoning"] === "string" && parsed["reasoning"].trim()
      ? parsed["reasoning"].trim().slice(0, 160)
      : undefined;

  const isClosedBag = parsed["isClosedBag"] === true;
  if (isClosedBag) {
    return {
      ok: true,
      category: "outros",
      material: itemName ? `${itemName.slice(0, 90)} (saco fechado)` : "Saco de lixo fechado",
      confidence: 0.92,
      ...(reasoning ? { reasoning } : { reasoning: "Abra o saco e deposite os itens individualmente." }),
    };
  }

  const rawCategory =
    parsed["materialCategory"] ??
    parsed["base_category"] ??
    parsed["category"] ??
    parsed["categoria"];

  const baseCategory =
    normalizeCategory(rawCategory) ??
    inferCategoryFromText(`${String(rawCategory ?? "")} ${itemName}`) ??
    "outros";

  const rawConf = Number(parsed["confidence"] ?? 0.92);
  const confidence =
    Number.isFinite(rawConf) && rawConf >= 0 && rawConf <= 1
      ? rawConf
      : rawConf > 1 && rawConf <= 100
        ? rawConf / 100
        : 0.92;

  const rawDirty = Number(parsed["dirty_score"] ?? (parsed["isClean"] === false ? 9 : 1));
  const dirtyScore = Number.isFinite(rawDirty) ? Math.max(0, Math.min(10, rawDirty)) : 1;
  const explicitlyDirty = parsed["isClean"] === false || dirtyScore >= 8;

  const isDirtyRecyclable = WASHABLE_CATEGORIES.has(baseCategory) && explicitlyDirty;
  const finalCategory: Category = isDirtyRecyclable ? "reciclavel_sujo" : baseCategory;

  const cleanName = (itemName || baseCategory).slice(0, 105);
  const material =
    isDirtyRecyclable && !/suj[oa]/i.test(cleanName) ? `${cleanName} (sujo)` : cleanName;

  return {
    ok: true,
    category: finalCategory,
    material,
    confidence,
    ...(reasoning ? { reasoning } : {}),
  };
}

async function callDirectGemini(
  geminiKey: string,
  model: string,
  parts: Array<{ inlineData: { mimeType: string; data: string } }>,
  useThinkingZero: boolean,
): Promise<{ ok: true; text: string } | { ok: false; status: number; message: string }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const generationConfig: Record<string, unknown> = {
    temperature: 0.1,
    maxOutputTokens: 512,
    responseMimeType: "application/json",
    responseSchema: GEMINI_RESPONSE_SCHEMA,
  };
  if (useThinkingZero) {
    generationConfig["thinkingConfig"] = { thinkingBudget: 0 };
  }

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
          parts: [
            { text: "Analise o resíduo na imagem e retorne o JSON classificado." },
            ...parts,
          ],
        },
      ],
      generationConfig,
    }),
    signal: AbortSignal.timeout(15000),
  });

  const raw = await res.text();
  if (!res.ok) {
    let apiMsg = "";
    try {
      const errJson = JSON.parse(raw) as { error?: { message?: string } };
      apiMsg = errJson.error?.message ?? "";
    } catch {
      apiMsg = raw.slice(0, 140);
    }
    return { ok: false, status: res.status, message: apiMsg || `HTTP ${res.status}` };
  }

  const json = JSON.parse(raw) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  return { ok: true, text };
}

async function classifyWithGeminiDirect(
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

  const modelsToTry = cachedDirectModel
    ? [cachedDirectModel, ...DIRECT_GEMINI_MODELS.filter((m) => m !== cachedDirectModel)]
    : [...DIRECT_GEMINI_MODELS];

  let lastError = "Falha de conexão com a API Gemini.";

  for (const model of modelsToTry) {
    try {
      let attempt = await callDirectGemini(geminiKey, model, parts, true);
      if (!attempt.ok && attempt.status === 400 && /thinking/i.test(attempt.message)) {
        attempt = await callDirectGemini(geminiKey, model, parts, false);
      }

      if (!attempt.ok) {
        if (attempt.status === 403 || (attempt.status === 400 && /api[_ ]?key/i.test(attempt.message))) {
          return {
            ok: false,
            reason: `Chave GEMINI_API_KEY recusada (${attempt.status}): ${attempt.message}`,
          };
        }
        if (attempt.status === 404) {
          lastError = `Modelo ${model} indisponível (404).`;
          continue;
        }
        if (attempt.status === 429) {
          lastError = "Limite gratuito por minuto atingido (429). Aguarde 10 segundos.";
          continue;
        }
        lastError = `Erro ${attempt.status} (${model}): ${attempt.message}`;
        continue;
      }

      cachedDirectModel = model;
      return parseVisionPayload(attempt.text);
    } catch (err) {
      const isTimeout = err instanceof Error && err.name === "TimeoutError";
      lastError = isTimeout
        ? `Tempo limite excedido (${model}). Tente novamente.`
        : `Falha de rede ao acessar ${model}: ${err instanceof Error ? err.message : "erro desconhecido"}`;
    }
  }

  return { ok: false, reason: lastError };
}

async function classifyWithLovableGateway(
  lovableKey: string,
  images: string[],
): Promise<Classification> {
  let lastError = "Falha ao contactar o gateway de IA.";

  for (const model of GATEWAY_GEMINI_MODELS) {
    try {
      const res = await fetch(LOVABLE_GATEWAY_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${lovableKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          max_tokens: 512,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: 'Analise o resíduo e responda apenas JSON: {"objectDetected":true,"item":"...","materialCategory":"plastico|metal|vidro|papel|organico|outros","isClean":true,"isClosedBag":false,"dirty_score":1,"confidence":0.95,"reasoning":"..."}',
                },
                ...images.map((url) => ({
                  type: "image_url" as const,
                  image_url: { url },
                })),
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!res.ok) {
        lastError = `Gateway de IA respondeu com erro (${res.status}) em ${model}.`;
        continue;
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content ?? "";
      return parseVisionPayload(content);
    } catch {
      lastError = `Não foi possível contactar o gateway de IA (${model}).`;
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
      return classifyWithGeminiDirect(geminiKey, data.images);
    }

    const lovableKey = cleanSecret(process.env["LOVABLE_API_KEY"]);
    if (lovableKey) {
      return classifyWithLovableGateway(lovableKey, data.images);
    }

    return { ok: false, reason: "Serviço de IA não configurado." };
  });

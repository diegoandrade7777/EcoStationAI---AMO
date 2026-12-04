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
  "gemini-2.5-flash",
  "gemini-3-flash-preview",
  "gemini-2.0-flash",
] as const;

const GATEWAY_GEMINI_MODELS = [
  "google/gemini-2.5-flash",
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
  "   - organico: casca de banana, restos de alimentos, cascas de frutas/legumes, borra de café, folhas, guardanapos/papéis engordurados com comida (NUNCA vai para reciclável sujo).",
  "   - plastico: garrafas PET, embalagens plásticas, potes, copos, tampas, frascos de limpeza/higiene, sacolas/sacos plásticos VAZIOS e ABERTOS.",
  "   - metal: latas de alumínio (refrigerante, cerveja), latas de aço (conserva, leite), tampas metálicas, marmitex/papel alumínio.",
  "   - vidro: garrafas de vidro, potes de conserva, frascos de molho/perfume, copos de vidro.",
  "   - papel: folhas de papel, papelão, caixas, jornais, revistas, caixinhas Tetra Pak/longa vida, sacolas de papel VAZIAS e ABERTAS.",
  "   - outros: rejeitos não recicláveis, tecidos/roupas/meias/calçados, eletrônicos (smartphone, celular, carregador, fone, cabos), pilhas, baterias, isopor sujo, bitucas, fraldas, OU qualquer saco de lixo fechado / sacola fechada (NUNCA classifique tecidos ou eletrônicos como organico).",
  "3. PROTOCOLO CONTAMINAÇÃO ZERO — REGRA CONSERVADORA DE 80% (isClean, dirty_score de 0 a 10 e cleanlinessConfidence de 0.0 a 1.0):",
  "   - Só marque isClean = true, dirty_score de 0 a 2 e cleanlinessConfidence >= 0.80 quando for VISIVELMENTE POSSÍVEL confirmar com pelo menos 80% de certeza que o item reciclável (plastico, metal, vidro, papel) está limpo e seco (ex.: garrafa PET transparente vazia/seca ou só com gotículas transparentes de água, folha de papel limpa e seca, pote transparente visivelmente limpo).",
  "   - EM CASO DE DÚVIDA, ENVIE PARA MATERIAL RECICLÁVEL SUJO (Hub Lava & Seca): Se NÃO der para saber com certeza se a lata, garrafa ou material reciclável está limpo — como latas de alumínio/aço (cujo interior é escuro/invisível), garrafas ou potes opacos/escuros, caixinhas Tetra Pak, embalagens fechadas/amassadas, umidade, manchas, óleo, gordura, resto de comida, molho, líquido escuro/colorido (café, refrigerante, suco) ou iluminação ruim — marque OBRIGATORIAMENTE isClean = false, dirty_score entre 5 e 10, e cleanlinessConfidence < 0.80.",
  "4. EXCEÇÃO ABSOLUTA — SACOS DE LIXO FECHADOS E SACOLAS FECHADAS: Se for um saco de lixo fechado (preto, azul, branco, etc.) ou QUALQUER sacola fechada/amarrada em geral (sacola plástica de mercado fechada/cheia, sacola de papel fechada, pacote opaco fechado que impeça ver o interior), marque isClosedBag = true e materialCategory = outros. NUNCA envie sacos fechados ou sacolas fechadas para reciclável sujo (Hub Lava & Seca).",
  "Seja direto: preencha reasoning com no máximo 8 palavras. Responda EXCLUSIVAMENTE com um objeto JSON válido.",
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
    cleanlinessConfidence: { type: "NUMBER" },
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
    "cleanlinessConfidence",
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
  if (/\b(lata|aluminio|alumínio|aco|aço|metal|ferro|cobre|marmitex)\b/.test(lower)) return "metal";
  if (/\b(pet|plastico|plástico|garrafa|copo|embalagem|pote|canudo|tampa)\b/.test(lower))
    return "plastico";
  if (/\b(vidro|conserva|frasco)\b/.test(lower)) return "vidro";
  if (/\b(papel|papelao|papelão|caixa|jornal|revista|folha|tetra\s*pak|cartonad[oa])\b/.test(lower))
    return "papel";
  if (/\b(outros|rejeito|isopor|pilha|bateria|eletronico|eletrônico|smartphone|celular|telefone|carregador|cabo|fone|notebook|meia|tecido|roupa|pano|calcado|calçado|tenis|tênis|saco|sacola|bituca|fralda)\b/.test(lower))
    return "outros";
  return null;
}

function normalizeUnitScore(raw: unknown, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  if (num >= 0 && num <= 1) return num;
  if (num > 1 && num <= 100) return num / 100;
  return fallback;
}

function isClosedBagText(itemName: string, reasoning?: string): boolean {
  const combined = `${itemName} ${reasoning ?? ""}`.toLowerCase();
  if (/\b(abert[oa]|vazi[oa])\b/.test(combined) && !/\b(saco\s+de\s+lixo)\b/.test(combined)) {
    return false;
  }
  return /\b(saco\s+de\s+lixo|saco\s+(?:pl[aá]stico\s+)?fechado|sacola\s+(?:pl[aá]stica\s+|de\s+papel\s+)?fechada|sacola\s+amarrada|saco\s+amarrado|saco\s+opaco\s+fechado|sacola\s+cheia)\b/.test(
    combined,
  );
}

export function parseVisionPayload(rawText: string): Classification {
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

  const isClosedBag = parsed["isClosedBag"] === true || isClosedBagText(itemName, reasoning);
  if (isClosedBag) {
    return {
      ok: true,
      category: "outros",
      material: itemName ? `${itemName.slice(0, 90)} (saco/sacola fechada)` : "Saco ou sacola fechada",
      confidence: 0.92,
      ...(reasoning
        ? { reasoning }
        : { reasoning: "Sacos e sacolas fechadas são bloqueados. Abra e deposite os itens individualmente." }),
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

  const confidence = normalizeUnitScore(parsed["confidence"], 0.92);

  const rawDirty = Number(parsed["dirty_score"] ?? (parsed["isClean"] === true ? 1 : 6));
  const dirtyScore = Number.isFinite(rawDirty) ? Math.max(0, Math.min(10, rawDirty)) : 6;
  const cleanlinessConfidence = normalizeUnitScore(
    parsed["cleanlinessConfidence"],
    parsed["isClean"] === true && dirtyScore <= 2 ? 0.85 : 0.4,
  );

  // Regra conservadora (80%): se não houver confirmação clara de limpeza, envia reciclável para o Hub Lava & Seca
  const uncertainOrDirty =
    parsed["isClean"] !== true || dirtyScore >= 3 || cleanlinessConfidence < 0.8;

  const isDirtyRecyclable = WASHABLE_CATEGORIES.has(baseCategory) && uncertainOrDirty;
  const finalCategory: Category = isDirtyRecyclable ? "reciclavel_sujo" : baseCategory;

  const cleanName = (itemName || baseCategory).slice(0, 105);
  const material =
    isDirtyRecyclable && !/suj[oa]|lava/i.test(cleanName) ? `${cleanName} (sujo)` : cleanName;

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
    maxOutputTokens: 320,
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
    signal: AbortSignal.timeout(12000),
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
    .map((url) => /^data:(image\/[a-zA-Z0-9.+-]+)(?:;[^,]+)?;base64,(.+)$/.exec(url))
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

      const parsed = parseVisionPayload(attempt.text);
      if (!parsed.ok && /vazia|inesperada|Falha ao ler JSON|formato inválido/i.test(parsed.reason)) {
        lastError = parsed.reason;
        continue;
      }

      cachedDirectModel = model;
      return parsed;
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
          max_tokens: 320,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: SYSTEM_PROMPT },
            {
              role: "user",
              content: [
                {
                  type: "text",
                  text: 'Analise o resíduo e responda apenas JSON: {"objectDetected":true,"item":"...","materialCategory":"plastico|metal|vidro|papel|organico|outros","isClean":false,"isClosedBag":false,"dirty_score":6,"cleanlinessConfidence":0.5,"confidence":0.95,"reasoning":"..."}',
                },
                ...images.map((url) => ({
                  type: "image_url" as const,
                  image_url: { url },
                })),
              ],
            },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (!res.ok) {
        lastError = `Gateway de IA respondeu com erro (${res.status}) em ${model}.`;
        continue;
      }

      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = json.choices?.[0]?.message?.content ?? "";
      const parsed = parseVisionPayload(content);
      if (!parsed.ok && /vazia|inesperada|Falha ao ler JSON|formato inválido/i.test(parsed.reason)) {
        lastError = parsed.reason;
        continue;
      }
      return parsed;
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
          signal: AbortSignal.timeout(12000),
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
    const lovableKey = cleanSecret(process.env["LOVABLE_API_KEY"]);

    if (geminiKey) {
      const directResult = await classifyWithGeminiDirect(geminiKey, data.images);
      if (directResult.ok || !lovableKey) {
        return directResult;
      }
      if (/indisponível|Limite|Tempo limite|Falha de rede|Erro \d+/i.test(directResult.reason)) {
        return classifyWithLovableGateway(lovableKey, data.images);
      }
      return directResult;
    }

    if (lovableKey) {
      return classifyWithLovableGateway(lovableKey, data.images);
    }

    return { ok: false, reason: "Serviço de IA não configurado." };
  });


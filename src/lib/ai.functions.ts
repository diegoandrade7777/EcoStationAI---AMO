import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { normalizeCategory, type Category } from "@/lib/ecostation";

export type AiStatus = { configured: boolean; online: boolean };
export type Classification =
  | { ok: true; category: Category; material: string; confidence: number }
  | { ok: false; reason: string };

function baseUrl() {
  const url = process.env["ECOSTATION_AI_URL"];
  return url ? url.replace(/\/+$/, "") : null;
}
function headers() {
  const h: Record<string, string> = { "content-type": "application/json" };
  const key = process.env["ECOSTATION_AI_KEY"];
  if (key) h["authorization"] = `Bearer ${key}`;
  return h;
}

export const getAiStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async (): Promise<AiStatus> => {
    const url = baseUrl();
    if (!url) return { configured: false, online: false };
    try {
      const res = await fetch(`${url}/health`, {
        headers: headers(),
        signal: AbortSignal.timeout(4000),
      });
      return { configured: true, online: res.ok };
    } catch {
      return { configured: true, online: false };
    }
  });

export const classifyWaste = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { images: string[] }) => {
    if (!Array.isArray(input.images) || input.images.length !== 4)
      throw new Error("São necessárias 4 imagens");
    for (const img of input.images) {
      if (typeof img !== "string" || !img.startsWith("data:image/") || img.length > 2_500_000)
        throw new Error("Imagem inválida");
    }
    return input;
  })
  .handler(async ({ data }): Promise<Classification> => {
    const url = baseUrl();
    if (!url) return { ok: false, reason: "Serviço de IA não configurado." };
    try {
      const res = await fetch(`${url}/classify`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ images: data.images }),
        signal: AbortSignal.timeout(30000),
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
  });

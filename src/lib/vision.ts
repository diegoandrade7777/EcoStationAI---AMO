import { normalizeCategory, type Category } from "@/lib/ecostation";
export type Classification = { ok: true; category: Category; material: string; confidence: number } | { ok: false; reason: string };
/** Malformed model output must never become a fabricated classification. */
export function parseVisionResult(text: string): Classification {
  try {
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const data: unknown = JSON.parse(cleaned);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    const p = data as Record<string, unknown>;
    if (p["detected"] === false) return { ok: false, reason: "Nenhum resíduo visível. Posicione o item diante da câmera." };
    const category = normalizeCategory(p["base_category"] ?? p["category"]);
    const confidence = p["confidence"];
    const material = p["label"] ?? p["material"];
    if (!category || typeof confidence !== "number" || !Number.isFinite(confidence) || confidence < 0 || confidence > 1 || typeof material !== "string" || !material.trim()) throw new Error();
    const dirty = p["dirty_score"];
    const washable = ["plastico", "metal", "vidro", "papel"].includes(category);
    const isDirty = washable && typeof dirty === "number" && Number.isFinite(dirty) && dirty >= 8 && dirty <= 10;
    return { ok: true, category: isDirty ? "reciclavel_sujo" : category, material: material.trim().slice(0,120), confidence };
  } catch {
    return { ok: false, reason: "A IA retornou dados incompletos ou fora do padrão. Nenhum descarte foi registrado." };
  }
}
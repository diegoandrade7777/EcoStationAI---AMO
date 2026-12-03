import { normalizeCategory, type Category } from "@/lib/ecostation";
export type Classification =
  | { ok: true; category: Category; material: string; confidence: number }
  | { ok: false; reason: string };

const WASHABLE_CATEGORIES: ReadonlySet<Category> = new Set([
  "plastico",
  "metal",
  "vidro",
  "papel",
]);

/** Malformed model output must never become a fabricated classification. */
export function parseVisionResult(text: string): Classification {
  try {
    const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const data: unknown = JSON.parse(cleaned);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    const p = data as Record<string, unknown>;
    if (p["detected"] === false || p["objectDetected"] === false) {
      return { ok: false, reason: "Nenhum resíduo visível. Posicione o item diante da câmera." };
    }
    const category = normalizeCategory(p["base_category"] ?? p["materialCategory"] ?? p["category"]);
    const confidence = p["confidence"];
    const material = p["label"] ?? p["material"] ?? p["item"];
    if (
      !category ||
      typeof confidence !== "number" ||
      !Number.isFinite(confidence) ||
      confidence < 0 ||
      confidence > 1 ||
      typeof material !== "string" ||
      !material.trim()
    ) {
      throw new Error();
    }

    if (p["isClosedBag"] === true) {
      return { ok: true, category: "outros", material: material.trim().slice(0, 120), confidence };
    }

    const dirty = p["dirty_score"];
    const cleanConf = p["cleanlinessConfidence"];
    const washable = WASHABLE_CATEGORIES.has(category);
    const uncertainOrDirty =
      p["isClean"] === false ||
      (typeof dirty === "number" && Number.isFinite(dirty) && dirty >= 3 && dirty <= 10) ||
      (typeof cleanConf === "number" && Number.isFinite(cleanConf) && cleanConf < 0.8);

    const finalCategory: Category = washable && uncertainOrDirty ? "reciclavel_sujo" : category;
    return {
      ok: true,
      category: finalCategory,
      material: material.trim().slice(0, 120),
      confidence,
    };
  } catch {
    return {
      ok: false,
      reason: "A IA retornou dados incompletos ou fora do padrão. Nenhum descarte foi registrado.",
    };
  }
}

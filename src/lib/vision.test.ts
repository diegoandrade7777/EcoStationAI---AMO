import { describe, it, expect } from "vitest";
import { parseVisionResult } from "./vision";

describe("Integridade da classificação", () => {
  it("não inventa confiança a partir de prosa ou resposta incompleta", () => {
    expect(parseVisionResult("Parece uma lata de metal").ok).toBe(false);
    expect(parseVisionResult('{"category":"metal","label":"Lata"}').ok).toBe(false);
  });

  it("preserva confiança real e categoria quando visivelmente limpo", () => {
    expect(
      parseVisionResult(
        '{"detected":true,"base_category":"metal","label":"Lata","confidence":0.97,"dirty_score":1}',
      ),
    ).toEqual({ ok: true, category: "metal", material: "Lata", confidence: 0.97 });
  });

  it("envia reciclável incerto ou sujo para reciclavel_sujo (Hub Lava & Seca)", () => {
    expect(
      parseVisionResult(
        '{"detected":true,"base_category":"metal","label":"Lata fechada/escura","confidence":0.94,"dirty_score":4,"cleanlinessConfidence":0.5}',
      ),
    ).toEqual({
      ok: true,
      category: "reciclavel_sujo",
      material: "Lata fechada/escura",
      confidence: 0.94,
    });
  });

  it("mantém sacos e sacolas fechadas em outros (bloqueado)", () => {
    expect(
      parseVisionResult(
        '{"detected":true,"base_category":"plastico","label":"Sacola fechada","confidence":0.95,"isClosedBag":true,"dirty_score":7}',
      ),
    ).toEqual({
      ok: true,
      category: "outros",
      material: "Sacola fechada",
      confidence: 0.95,
    });
  });

  it("não registra quando não há resíduo", () => {
    expect(parseVisionResult('{"detected":false}').ok).toBe(false);
  });
});

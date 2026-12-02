import { describe, it, expect } from "vitest";
import { parseVisionResult } from "./vision";
describe("Integridade da classificação", () => {
 it("não inventa confiança a partir de prosa ou resposta incompleta",()=>{
  expect(parseVisionResult("Parece uma lata de metal").ok).toBe(false);
  expect(parseVisionResult('{"category":"metal","label":"Lata"}').ok).toBe(false);
 });
 it("preserva confiança real e categoria",()=>{ expect(parseVisionResult('{"detected":true,"base_category":"metal","label":"Lata","confidence":0.97,"dirty_score":1}')).toEqual({ok:true,category:"metal",material:"Lata",confidence:0.97}); });
 it("não registra quando não há resíduo",()=>{ expect(parseVisionResult('{"detected":false}').ok).toBe(false); });
});
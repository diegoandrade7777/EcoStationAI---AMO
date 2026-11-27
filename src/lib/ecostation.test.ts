import { describe, expect, it } from "vitest";
import {
  DEFAULT_ALERT_THRESHOLD,
  isAlert,
  maskRa,
  normalizeCategory,
  revenue,
} from "@/lib/ecostation";

describe("regras EcoStation", () => {
  it("limite inicial de alerta é 70%", () => {
    expect(DEFAULT_ALERT_THRESHOLD).toBe(70);
    expect(isAlert(70, DEFAULT_ALERT_THRESHOLD)).toBe(true);
    expect(isAlert(69.9, DEFAULT_ALERT_THRESHOLD)).toBe(false);
  });
  it("receita só existe com peso e preço reais", () => {
    expect(revenue(null, 2)).toBeNull();
    expect(revenue(3, null)).toBeNull();
    expect(revenue(2.5, 1.2)).toBe(3);
  });
  it("RA aparece parcialmente protegido no ranking", () => {
    expect(maskRa("20240123")).toBe("•••••123");
  });
  it("aceita apenas as seis categorias", () => {
    expect(normalizeCategory("Plastic")).toBe("plastico");
    expect(normalizeCategory("banana")).toBeNull();
  });
});

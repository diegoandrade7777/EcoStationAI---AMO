import { describe, it, expect } from "vitest";
import { maintenanceAlert, periodRange, previousRange, validCoords } from "@/lib/ecostation";

const now = new Date(2026, 10, 30, 10, 0);

describe("alertas de manutenção", () => {
  it("equipamento com defeito sempre alerta", () => {
    expect(maintenanceAlert("defeito", null, now)).toBe("defeito");
  });
  it("manutenção vencida alerta", () => {
    expect(maintenanceAlert("operacional", "2026-11-29", now)).toBe("vencida");
  });
  it("manutenção em até 7 dias alerta como próxima", () => {
    expect(maintenanceAlert("operacional", "2026-12-07", now)).toBe("proxima");
  });
  it("manutenção distante não alerta", () => {
    expect(maintenanceAlert("operacional", "2026-12-20", now)).toBeNull();
  });
  it("equipamento inativo não alerta", () => {
    expect(maintenanceAlert("inativo", "2026-11-01", now)).toBeNull();
  });
});

describe("filtros de período", () => {
  it("hoje cobre apenas o dia atual", () => {
    const r = periodRange("hoje", now);
    expect(r.start).toEqual(new Date(2026, 10, 30));
    expect(r.end).toEqual(new Date(2026, 11, 1));
  });
  it("últimos 7 dias inclui hoje e 6 dias anteriores", () => {
    expect(periodRange("7d", now).start).toEqual(new Date(2026, 10, 24));
  });
  it("este ano começa em 1º de janeiro", () => {
    expect(periodRange("ano", now).start).toEqual(new Date(2026, 0, 1));
  });
  it("personalizado inclui o dia final", () => {
    const r = periodRange("custom", now, "2026-11-01", "2026-11-10");
    expect(r.start).toEqual(new Date(2026, 10, 1));
    expect(r.end).toEqual(new Date(2026, 10, 11));
  });
  it("período anterior tem o mesmo tamanho", () => {
    const p = previousRange(periodRange("7d", now));
    expect(p.start).toEqual(new Date(2026, 10, 17));
    expect(p.end).toEqual(new Date(2026, 10, 24));
  });
});

describe("coordenadas", () => {
  it("rejeita coordenadas ausentes ou fora do intervalo", () => {
    expect(validCoords(null, -46)).toBe(false);
    expect(validCoords(95, 10)).toBe(false);
    expect(validCoords(-23.55, -46.63)).toBe(true);
  });
});

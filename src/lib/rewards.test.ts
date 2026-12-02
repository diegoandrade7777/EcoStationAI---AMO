import { describe, it, expect } from "vitest";
import { canRedeem, rewardSchema, redemptionStatus } from "./rewards";
const reward = { category_id: "supermercado", title: "Desconto", description: "", conditions: "Operação autorizada", cost_points: 200, stock: 1, discount_brl: 5, validity_days: 30, active: true, authorized_operation: true };
describe("Recompensas", () => {
  it("proíbe custo inferior a 200 EcoPoints", () => {
    expect(rewardSchema.safeParse({ ...reward, cost_points: 199 }).success).toBe(false);
    expect(rewardSchema.safeParse({ ...reward, cost_points: 200 }).success).toBe(true);
  });
  it("exige saldo suficiente", () => {
    expect(canRedeem(reward,199)).toBe(false); expect(canRedeem(reward,200)).toBe(true);
  });
  it("exige estoque disponível", () => { expect(canRedeem({...reward,stock:0},500)).toBe(false); });
  it("não libera proposta sem operação autorizada", () => { expect(canRedeem({...reward,authorized_operation:false},500)).toBe(false); expect(rewardSchema.safeParse({...reward,authorized_operation:false}).success).toBe(false); });
  it("apresenta cupom vencido como expirado sem alterar cancelamentos", () => {
    const expires_at="2026-12-01T00:00:00Z";
    expect(redemptionStatus({status:"disponivel",expires_at},Date.parse("2026-12-02T00:00:00Z"))).toBe("expirado");
    expect(redemptionStatus({status:"cancelado",expires_at},Date.parse("2026-12-02T00:00:00Z"))).toBe("cancelado");
  });
});
import { z } from "zod";
import type { Tables } from "@/integrations/supabase/types";

export const MIN_REWARD_POINTS = 200;
export const REWARD_CATEGORIES = { transporte: "Transporte público", supermercado: "Supermercados", faculdade: "Faculdade" } as const;
export const rewardSchema = z.object({
  category_id: z.enum(["transporte", "supermercado", "faculdade"]),
  title: z.string().trim().min(2), description: z.string().trim(), conditions: z.string().trim(),
  cost_points: z.number().int().min(MIN_REWARD_POINTS), stock: z.number().int().min(0),
  discount_brl: z.number().min(0).nullable(), validity_days: z.number().int().min(1).max(3650).nullable(),
  active: z.boolean(), authorized_operation: z.boolean(),
}).refine((r) => !r.active || (r.authorized_operation && r.conditions.length >= 3), { message: "A ativação exige operação autorizada e condições de utilização." });
export type Reward = Tables<"rewards">;
export type Redemption = Tables<"reward_redemptions">;
export function redemptionStatus(r: Pick<Redemption, "status" | "expires_at">, now = Date.now()) {
  return r.status === "disponivel" && r.expires_at && new Date(r.expires_at).getTime() <= now ? "expirado" : r.status;
}
export const STATUS_LABEL: Record<string,string> = { pendente: "Pendente", disponivel: "Disponível", utilizado: "Utilizado", cancelado: "Cancelado", expirado: "Expirado" };
export function canRedeem(r: Pick<Reward, "active" | "authorized_operation" | "stock" | "cost_points">, balance: number) {
  return r.active && r.authorized_operation && r.stock > 0 && r.cost_points >= 200 && balance >= r.cost_points;
}
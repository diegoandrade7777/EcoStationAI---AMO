/* eslint-disable @typescript-eslint/no-explicit-any -- server-side Supabase queries and metadata */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  DEFAULT_DESTINATION_BY_CATEGORY,
  DEFAULT_POINTS_BY_CATEGORY,
  DEFAULT_PRICE_PER_KG_BY_CATEGORY,
  DEFAULT_WEIGHT_KG_BY_CATEGORY,
  type Category,	
} from "@/lib/ecostation";

export type TotemCitizen = {
  id: string;
  ra: string;
  name: string;
  status: string;
  points: number;
};
let defaultsEnsured = false;

const DEFAULT_PUBLIC_REWARDS = [
  {
    title: "1 Ticket de Ônibus",
    category_id: "transporte",
    cost_points: 500,
    discount_brl: null,
    description: "Crédito equivalente a 1 passagem de ônibus urbano.",
    conditions: "Válido para 1 passagem de ônibus urbano. Apresente o código do voucher.",
    stock: 999,
    validity_days: 30,
  },
  {
    title: "1 Casquinha no McDonald's",
    category_id: "supermercado",
    cost_points: 700,
    discount_brl: null,
    description: "Vale 1 casquinha tradicional no McDonald's.",
    conditions: "Válido para 1 casquinha tradicional no McDonald's. Apresente o código do voucher.",
    stock: 999,
    validity_days: 30,
  },
] as const;

async function ensureDefaultRewards(supabaseAdmin: any): Promise<void> {
  const { data: existing } = await supabaseAdmin
    .from("rewards")
    .select("id,title,active,authorized_operation,stock,cost_points");

  const rows = (existing ?? []) as Array<{
    id: string;
    title: string;
    active: boolean;
    authorized_operation: boolean;
    stock: number;
    cost_points: number;
  }>;

  for (const def of DEFAULT_PUBLIC_REWARDS) {
    const match = rows.find((r) => r.title.toLowerCase() === def.title.toLowerCase());
    if (!match) {
      await supabaseAdmin.from("rewards").insert({
        title: def.title,
        category_id: def.category_id,
        cost_points: def.cost_points,
        discount_brl: def.discount_brl,
        description: def.description,
        conditions: def.conditions,
        stock: def.stock,
        validity_days: def.validity_days,
        active: true,
        authorized_operation: true,
      });
    } else if (!match.active || !match.authorized_operation || match.cost_points !== def.cost_points) {
      await supabaseAdmin
        .from("rewards")
        .update({
          active: true,
          authorized_operation: true,
          cost_points: def.cost_points,
          stock: Math.max(match.stock, 50),
          conditions: def.conditions,
        })
        .eq("id", match.id);
    }
  }
}

async function getNextSequentialNumber(supabaseAdmin: any): Promise<number> {
  const { data } = await supabaseAdmin.from("citizens").select("ra");
  let maxSeq = 0;
  for (const row of (data ?? []) as Array<{ ra: string | null }>) {
    const ra = (row.ra ?? "").trim();
    if (/^\d{1,6}$/.test(ra)) {
      const n = Number.parseInt(ra, 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return maxSeq + 1;
}

async function isStaffUser(supabaseAdmin: any, userId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("user_roles")
    .select("role")
    .eq("user_id", userId);
  return Array.isArray(data) && data.length > 0;
}

async function ensureUserCitizen(supabaseAdmin: any, userId: string): Promise<TotemCitizen> {
  const { data: userRes, error: userErr } = await supabaseAdmin.auth.admin.getUserById(userId);
  if (userErr || !userRes?.user) {
    throw new Error("Não foi possível identificar sua conta.");
  }

  const user = userRes.user;
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const existingRa = typeof meta["ra"] === "string" ? meta["ra"].trim() : "";

  if (existingRa) {
    const { data: existing } = await supabaseAdmin
      .from("citizen_balances")
      .select("id,ra,name,status,points")
      .eq("ra", existingRa)
      .maybeSingle();

    if (existing && existing.id) {
      return {
        id: existing.id,
        ra: existing.ra ?? existingRa,
        name: existing.name ?? "Cidadão",
        status: existing.status ?? "ativo",
        points: Number(existing.points ?? 0),
      };
    }
  }

  const metaName =
    (typeof meta["name"] === "string" && meta["name"].trim()) ||
    (typeof meta["full_name"] === "string" && meta["full_name"].trim()) ||
    "";
  const emailName = (user.email ?? "").split("@")[0]?.trim() || "";
  let nextNum = existingRa ? 0 : await getNextSequentialNumber(supabaseAdmin);

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidateRa = existingRa && attempt === 0 ? existingRa : String(nextNum + attempt).padStart(4, "0");
    const displayName = (metaName || emailName || `Cidadão ${candidateRa}`).slice(0, 80);

    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from("citizens")
      .insert({ ra: candidateRa, name: displayName, status: "ativo" })
      .select("id,ra,name,status")
      .single();

    if (!insertErr && inserted) {
      await supabaseAdmin.auth.admin.updateUserById(userId, {
        user_metadata: { ...meta, ra: candidateRa },
      });
      return {
        id: inserted.id,
        ra: inserted.ra,
        name: inserted.name,
        status: inserted.status,
        points: 0,
      };
    }

    if (existingRa && attempt === 0) {
      const { data: retry } = await supabaseAdmin
        .from("citizen_balances")
        .select("id,ra,name,status,points")
        .eq("ra", existingRa)
        .maybeSingle();
      if (retry && retry.id) {
        return {
          id: retry.id,
          ra: retry.ra ?? existingRa,
          name: retry.name ?? displayName,
          status: retry.status ?? "ativo",
          points: Number(retry.points ?? 0),
        };
      }
      nextNum = await getNextSequentialNumber(supabaseAdmin);
    }
  }

  throw new Error("Não foi possível criar seu perfil de reciclagem.");
}

async function assertCitizenAccess(
  supabaseAdmin: any,
  userId: string,
  citizenId: string,
): Promise<void> {
  if (await isStaffUser(supabaseAdmin, userId)) return;
  const own = await ensureUserCitizen(supabaseAdmin, userId);
  if (own.id !== citizenId) {
    throw new Error("Você só pode registrar operações na sua própria conta.");
  }
}

async function ensureDefaultMaterialRules(supabaseAdmin: any): Promise<void> {
  const { data: existing } = await supabaseAdmin
    .from("material_rules")
    .select("category,destination,points,price_per_kg,active");

  const map = new Map<string, { destination: string | null; points: number | null; price_per_kg: number | null; active: boolean }>();
  for (const row of (existing ?? []) as Array<{
    category: string;
    destination: string | null;
    points: number | null;
      price_per_kg: number | null;
    active: boolean;
  }>) {
    map.set(row.category, row);
  }

  for (const cat of Object.keys(DEFAULT_DESTINATION_BY_CATEGORY) as Category[]) {
    const targetDest = DEFAULT_DESTINATION_BY_CATEGORY[cat];
    const targetPts = DEFAULT_POINTS_BY_CATEGORY[cat];
    const cur = map.get(cat);
    if (!cur) {
      await supabaseAdmin.from("material_rules").insert({
        category: cat,
        destination: targetDest,
        points: targetPts,
        price_per_kg: DEFAULT_PRICE_PER_KG_BY_CATEGORY[cat],
        active: true,
      });
    } else if (
      (cat === "vidro" && cur.destination === "seco") ||
      (cat === "outros" && cur.destination === "bloqueado") ||
      (cat === "organico" && cur.destination === "seco")
    ) {
      await supabaseAdmin
        .from("material_rules")
        .update({ destination: targetDest, points: cur.points ?? targetPts, price_per_kg: cur.price_per_kg ?? DEFAULT_PRICE_PER_KG_BY_CATEGORY[cat], active: true })
        .eq("category", cat);
    } else if (cur.price_per_kg === null) {
      await supabaseAdmin
        .from("material_rules")
        .update({ price_per_kg: DEFAULT_PRICE_PER_KG_BY_CATEGORY[cat] })
        .eq("category", cat);
    }
  }
}

export const getTotemBootstrap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!defaultsEnsured) {
   await Promise.all([ensureDefaultRewards(supabaseAdmin), ensureDefaultMaterialRules(supabaseAdmin)]);
      defaultsEnsured = true;
    }

    const [stationsRes, rulesRes, rewardsRes] = await Promise.all([
      supabaseAdmin.from("stations").select("id,name").order("name"),
      supabaseAdmin.from("material_rules").select("*"),
      supabaseAdmin
        .from("rewards")
        .select("*")
        .eq("active", true)
        .eq("authorized_operation", true)
        .order("cost_points", { ascending: true }),
    ]);

    return {
      stations: stationsRes.data ?? [],
      rules: rulesRes.data ?? [],
      rewards: rewardsRes.data ?? [],
    };
  });

export const getMyCitizenProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const citizen = await ensureUserCitizen(supabaseAdmin, context.userId);
    const { data: redemptions } = await supabaseAdmin
      .from("reward_redemptions")
      .select("*")
      .eq("citizen_id", citizen.id)
      .order("created_at", { ascending: false })
      .limit(5);

    return {
      citizen,
      redemptions: redemptions ?? [],
    };
  });

export const getCitizenRedemptions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { citizenId: string }) => input)
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCitizenAccess(supabaseAdmin, context.userId, data.citizenId);
    const { data: redemptions } = await supabaseAdmin
      .from("reward_redemptions")
      .select("*")
      .eq("citizen_id", data.citizenId)
      .order("created_at", { ascending: false })
      .limit(5);
    return redemptions ?? [];
  });

export const confirmTotemDiscard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      citizenId: string;
      stationId: string;
      category: string;
      material: string;
      confidence: number;
    }) => input,
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCitizenAccess(supabaseAdmin, context.userId, data.citizenId);

    const [{ data: citizen }, { data: station }, { data: rule }] = await Promise.all([
      supabaseAdmin.from("citizens").select("id,status").eq("id", data.citizenId).maybeSingle(),
      supabaseAdmin.from("stations").select("id,status").eq("id", data.stationId).maybeSingle(),
      supabaseAdmin
        .from("material_rules")
        .select("category,destination,points,active")
        .eq("category", data.category)
        .maybeSingle(),
    ]);

    if (!citizen || citizen.status !== "ativo") {
      throw new Error("Cidadão inexistente ou bloqueado.");
    }
    if (!station || station.status !== "ativa") {
      throw new Error("Selecione uma estação ativa para confirmar o descarte.");
    }
    if (rule && !rule.active) {
      throw new Error("Descarte desativado para esta categoria.");
    }

    const catKey = data.category as Category;
    const rawDest =
      rule?.destination ?? DEFAULT_DESTINATION_BY_CATEGORY[catKey] ?? "seco";
    const resolvedDest =
      catKey === "outros" && rawDest === "bloqueado" ? "nao_reciclavel" : rawDest;
    const resolvedPts =
      rule?.points != null ? Number(rule.points) : (DEFAULT_POINTS_BY_CATEGORY[catKey] ?? 10);
    const awardedPoints = resolvedDest === "nao_reciclavel" ? 0 : resolvedPts;

    const { data: inserted, error } = await supabaseAdmin
      .from("discards")
      .insert({
        citizen_id: data.citizenId,
        station_id: data.stationId,
        operator_id: context.userId,
        category: data.category,
        material: data.material.trim().slice(0, 120),
        confidence: data.confidence,
        destination: resolvedDest,
        points: awardedPoints,
            weight_kg: DEFAULT_WEIGHT_KG_BY_CATEGORY[catKey] ?? 0.05,
        status: "confirmado",
      })
      .select("*")
      .single();

    if (error || !inserted) {
      throw new Error(error?.message ?? "Não foi possível registrar o descarte.");
    }

    return inserted;
  });

export const redeemTotemReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      citizenId: string;
      rewardId: string;
      requestId: string;
      stationId?: string | undefined;
    }) => input,
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCitizenAccess(supabaseAdmin, context.userId, data.citizenId);

    const { data: existing } = await supabaseAdmin
      .from("reward_redemptions")
      .select("*")
      .eq("request_id", data.requestId)
      .maybeSingle();

    if (existing) return existing;

    const [{ data: wallet }, { data: reward }] = await Promise.all([
      supabaseAdmin
        .from("citizen_balances")
        .select("id,status,points")
        .eq("id", data.citizenId)
        .maybeSingle(),
      supabaseAdmin.from("rewards").select("*").eq("id", data.rewardId).maybeSingle(),
    ]);

    if (!wallet || wallet.status !== "ativo") {
      throw new Error("Cidadão inexistente ou bloqueado.");
    }
    if (!reward || !reward.active || !reward.authorized_operation) {
      throw new Error("Recompensa indisponível no momento.");
    }
    if (reward.stock < 1) {
      throw new Error("Recompensa sem estoque disponível.");
    }
    if (Number(wallet.points ?? 0) < reward.cost_points) {
      throw new Error("Saldo de EcoPoints insuficiente para este resgate.");
    }

    const { data: updatedReward, error: stockErr } = await supabaseAdmin
      .from("rewards")
      .update({ stock: reward.stock - 1 })
      .eq("id", reward.id)
      .gte("stock", 1)
      .select("id")
      .maybeSingle();

    if (stockErr || !updatedReward) {
      throw new Error("Recompensa sem estoque disponível.");
    }

    const expiresAt =
      reward.validity_days != null
        ? new Date(Date.now() + reward.validity_days * 86400000).toISOString()
        : null;

    const { data: redemption, error: redErr } = await supabaseAdmin
      .from("reward_redemptions")
      .insert({
        citizen_id: data.citizenId,
        reward_id: reward.id,
        station_id: data.stationId ?? null,
        operator_id: context.userId,
        request_id: data.requestId,
        reward_title: reward.title,
        category_id: reward.category_id,
        conditions: reward.conditions,
        discount_brl: reward.discount_brl,
        points: reward.cost_points,
        expires_at: expiresAt,
      })
      .select("*")
      .single();

    if (redErr || !redemption) {
      await supabaseAdmin.from("rewards").update({ stock: reward.stock }).eq("id", reward.id);
      throw new Error(redErr?.message ?? "Não foi possível gerar o voucher.");
    }

    await supabaseAdmin.from("reward_events").insert({
      redemption_id: redemption.id,
      action: "resgate",
      actor_id: context.userId,
    });

    return redemption;
  });
export const registerCitizenAccount = createServerFn({ method: "POST" })
.inputValidator((input: { name: string; email: string; password: string }) => {
  const name = (input.name ?? "").trim();
    const email = (input.email ?? "").trim().toLowerCase();
    const password = input.password ?? "";
    if (name.length < 2) throw new Error("Informe seu nome.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("E-mail inválido.");
    if (password.length < 1) throw new Error("Informe uma senha.");
    return { name: name.slice(0, 80), email, password };
  })
.handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email: data.email,
      password: data.password,
      email_confirm: true,
      user_metadata: { name: data.name },
    });
    if (error || !created?.user) {
      const msg = error?.message ?? "Não foi possível criar a conta.";
      if (/already|registered|exists/i.test(msg)) {
        throw new Error("Este e-mail já está cadastrado. Faça login.");
      }
      throw new Error(msg);
    }
    return { ok: true, userId: created.user.id };
  });


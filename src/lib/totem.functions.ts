/* eslint-disable @typescript-eslint/no-explicit-any -- server-side Supabase RPCs and metadata */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type TotemCitizen = {
  id: string;
  ra: string;
  name: string;
  status: string;
  points: number;
};

function generateNumericIdFromUuid(userId: string): string {
  let hash = 2166136261;
  for (let i = 0; i < userId.length; i++) {
    hash ^= userId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const num = (hash >>> 0) % 90000000;
  return String(10000000 + num);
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
  const rawRa = typeof meta["ra"] === "string" ? meta["ra"].trim() : "";
  const ra = rawRa || generateNumericIdFromUuid(userId);

  if (!rawRa) {
    await supabaseAdmin.auth.admin.updateUserById(userId, {
      user_metadata: { ...meta, ra },
    });
  }

  const { data: existing } = await supabaseAdmin
    .from("citizen_balances")
    .select("id,ra,name,status,points")
    .eq("ra", ra)
    .maybeSingle();

  if (existing && existing.id) {
    return {
      id: existing.id,
      ra: existing.ra ?? ra,
      name: existing.name ?? "Cidadão",
      status: existing.status ?? "ativo",
      points: Number(existing.points ?? 0),
    };
  }

  const metaName = typeof meta["name"] === "string" ? meta["name"].trim() : "";
  const emailName = (user.email ?? "").split("@")[0]?.trim() || "";
  const displayName = (metaName || emailName || `Cidadão ${ra.slice(-4)}`).slice(0, 80);

  const { data: inserted, error: insertErr } = await supabaseAdmin
    .from("citizens")
    .insert({ ra, name: displayName, status: "ativo" })
    .select("id,ra,name,status")
    .single();

  if (insertErr || !inserted) {
    const { data: retry } = await supabaseAdmin
      .from("citizen_balances")
      .select("id,ra,name,status,points")
      .eq("ra", ra)
      .maybeSingle();
    if (retry && retry.id) {
      return {
        id: retry.id,
        ra: retry.ra ?? ra,
        name: retry.name ?? displayName,
        status: retry.status ?? "ativo",
        points: Number(retry.points ?? 0),
      };
    }
    throw new Error(insertErr?.message ?? "Não foi possível criar seu perfil de reciclagem.");
  }

  return {
    id: inserted.id,
    ra: inserted.ra,
    name: inserted.name,
    status: inserted.status,
    points: 0,
  };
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

export const getTotemBootstrap = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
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
    const { data: rpcData, error } = await supabaseAdmin.rpc("confirm_discard", {
      _citizen_id: data.citizenId,
      _station_id: data.stationId,
      _category: data.category,
      _material: data.material,
      _confidence: data.confidence,
    });
    if (error) throw new Error(error.message);
    return rpcData;
  });

export const redeemTotemReward = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      citizenId: string;
      rewardId: string;
      requestId: string;
      stationId?: string;
    }) => input,
  )
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await assertCitizenAccess(supabaseAdmin, context.userId, data.citizenId);
    const { data: rpcData, error } = await supabaseAdmin.rpc("redeem_reward", {
      _citizen_id: data.citizenId,
      _reward_id: data.rewardId,
      _request_id: data.requestId,
      _station_id: data.stationId ?? undefined,
    });
    if (error) throw new Error(error.message);
    return rpcData;
  });

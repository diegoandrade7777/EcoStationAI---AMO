/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed rows from joined views and external payloads */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  DEFAULT_DESTINATION_BY_CATEGORY,
  DEFAULT_POINTS_BY_CATEGORY,
  DEFAULT_PRICE_PER_KG_BY_CATEGORY,
  DEFAULT_WEIGHT_KG_BY_CATEGORY,
  type Category,
} from "@/lib/ecostation";

async function assertAdmin(supabase: any, userId: string) {
  const { data } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Apenas administradores");
}

export type StaffMember = { id: string; email: string; roles: string[]; createdAt: string };

export const listAccounts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<StaffMember[]> => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ perPage: 200 });
    if (error) throw new Error(error.message);
    const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role");
    return data.users.map((u) => ({
      id: u.id,
      email: u.email ?? "",
      createdAt: u.created_at,
      roles: (roles ?? []).filter((r) => r.user_id === u.id).map((r) => r.role),
    }));
  });

export const grantCitizenCredits = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { citizenId: string; points: number; reason?: string }) => {
    const pts = Math.round(Number(input.points));
    if (!input.citizenId || !Number.isFinite(pts) || pts < 1 || pts > 100000) {
      throw new Error("Informe uma quantidade válida entre 1 e 100.000 créditos.");
    }
    return {
      citizenId: input.citizenId,
      points: pts,
      reason: typeof input.reason === "string" ? input.reason.trim().slice(0, 80) : "",
    };
  })
  .handler(async ({ context, data }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: citizen } = await supabaseAdmin
      .from("citizens")
      .select("id,name")
      .eq("id", data.citizenId)
      .maybeSingle();

    if (!citizen) throw new Error("Cidadão não encontrado.");

    const label = data.reason
      ? `Crédito admin: ${data.reason}`.slice(0, 120)
      : "Crédito administrativo (EcoPoints)";

    const { error } = await supabaseAdmin.from("discards").insert({
      citizen_id: data.citizenId,
      station_id: null,
      operator_id: context.userId,
      category: "outros",
      material: label,
      confidence: 1,
      destination: "seco",
      points: data.points,
      status: "confirmado",
    });

    if (error) throw new Error(error.message);
    return { ok: true, points: data.points, name: citizen.name };
  });
export const seedSymposiumData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    for (const cat of Object.keys(DEFAULT_DESTINATION_BY_CATEGORY) as Category[]) {
      const dest = DEFAULT_DESTINATION_BY_CATEGORY[cat];
      const pts = DEFAULT_POINTS_BY_CATEGORY[cat];
      const price = DEFAULT_PRICE_PER_KG_BY_CATEGORY[cat];
      const { data: existingRule } = await supabaseAdmin
        .from("material_rules")
        .select("category")
        .eq("category", cat)
        .maybeSingle();

      if (!existingRule) {
        await supabaseAdmin.from("material_rules").insert({
          category: cat,
          destination: dest,
          points: pts,
          price_per_kg: price,
          active: true,
        });
      } else {
        await supabaseAdmin
          .from("material_rules")
          .update({
            destination: dest,
            points: pts,
            price_per_kg: price,
            active: true,
          })
          .eq("category", cat);
      }
    }

    const sampleStations = [
      { name: "UAM Mooca — Bloco A", location: "Campus Mooca · Piso Térreo", latitude: -23.5535, longitude: -46.5978, status: "ativa" },
      { name: "UAM Mooca — Praça de Alimentação", location: "Campus Mooca · Convivência", latitude: -23.5542, longitude: -46.5969, status: "ativa" },
      { name: "Estação Bresser-Mooca", location: "Metrô Bresser-Mooca", latitude: -23.5464, longitude: -46.6074, status: "ativa" },
    ];

    const { data: existingStations } = await supabaseAdmin.from("stations").select("id,name,status");
    const stationIds: string[] = [];
    for (const st of sampleStations) {
      const found = (existingStations ?? []).find((x: any) => x.name === st.name);
      if (found) {
        stationIds.push(found.id);
      } else {
        const { data: ins } = await supabaseAdmin.from("stations").insert(st).select("id").single();
        if (ins?.id) stationIds.push(ins.id);
      }
    }
    const firstSt = existingStations?.[0];
    if (stationIds.length === 0 && firstSt) {
      stationIds.push(firstSt.id);
    }

    if (stationIds.length > 0) {
      const now = Date.now();
      const st0 = stationIds[0]!;
      const st1 = stationIds[1] ?? st0;
      const st2 = stationIds[2] ?? st0;
      const telemetryRows = [
        { station_id: st0, compartment: "seco", fill_percent: 62, recorded_at: new Date(now - 30 * 60000).toISOString() },
        { station_id: st0, compartment: "lava_seca", fill_percent: 78, recorded_at: new Date(now - 20 * 60000).toISOString() },
        { station_id: st0, compartment: "vidro", fill_percent: 45, recorded_at: new Date(now - 15 * 60000).toISOString() },
        { station_id: st0, compartment: "bloqueado", fill_percent: 54, recorded_at: new Date(now - 12 * 60000).toISOString() },
        { station_id: st1, compartment: "seco", fill_percent: 84, recorded_at: new Date(now - 10 * 60000).toISOString() },
        { station_id: st1, compartment: "nao_reciclavel", fill_percent: 38, recorded_at: new Date(now - 8 * 60000).toISOString() },
        { station_id: st2, compartment: "lava_seca", fill_percent: 49, recorded_at: new Date(now - 5 * 60000).toISOString() },
      ];
      await supabaseAdmin.from("telemetry_readings").insert(telemetryRows);
      await supabaseAdmin
        .from("stations")
        .update({ last_seen_at: new Date(now).toISOString() })
        .in("id", stationIds);
    }

    const sampleCitizens = [
      { ra: "0001", name: "Diego Andrade", status: "ativo" },
      { ra: "0002", name: "Yago Cavden", status: "ativo" },
      { ra: "0003", name: "Ana Beatriz Silva", status: "ativo" },
      { ra: "0004", name: "Lucas Ferreira", status: "ativo" },
      { ra: "0005", name: "Mariana Costa", status: "ativo" },
      { ra: "0006", name: "Rafael Mendes", status: "ativo" },
    ];
    const { data: existingCitizens } = await supabaseAdmin.from("citizens").select("id,ra");
    const citizenIds: string[] = [];
    for (const c of sampleCitizens) {
      const found = (existingCitizens ?? []).find((x: any) => x.ra === c.ra);
      if (found) {
        citizenIds.push(found.id);
      } else {
        const { data: ins } = await supabaseAdmin.from("citizens").insert(c).select("id").single();
        if (ins?.id) citizenIds.push(ins.id);
      }
    }

    const sampleDiscards: Array<{ cat: Category; mat: string; daysAgo: number; conf: number }> = [
      { cat: "plastico", mat: "Garrafa PET 500ml", daysAgo: 18, conf: 0.96 },
      { cat: "metal", mat: "Lata de alumínio", daysAgo: 17, conf: 0.98 },
      { cat: "papel", mat: "Caixa de papelão", daysAgo: 16, conf: 0.94 },
      { cat: "vidro", mat: "Garrafa de vidro", daysAgo: 15, conf: 0.95 },
      { cat: "reciclavel_sujo", mat: "Pote plástico com molho", daysAgo: 14, conf: 0.91 },
      { cat: "organico", mat: "Casca de banana", daysAgo: 13, conf: 0.97 },
      { cat: "outros", mat: "Sacola plástica fechada", daysAgo: 12, conf: 0.93 },
      { cat: "metal", mat: "Lata de refrigerante (suja)", daysAgo: 11, conf: 0.89 },
      { cat: "reciclavel_sujo", mat: "Lata de aço sem tampa", daysAgo: 10, conf: 0.88 },
      { cat: "plastico", mat: "Frasco de shampoo limpo", daysAgo: 9, conf: 0.95 },
      { cat: "papel", mat: "Folhas de caderno", daysAgo: 8, conf: 0.97 },
      { cat: "vidro", mat: "Pote de conserva limpo", daysAgo: 7, conf: 0.94 },
      { cat: "organico", mat: "Maçã mordida", daysAgo: 6, conf: 0.96 },
      { cat: "plastico", mat: "Garrafa PET 2L", daysAgo: 5, conf: 0.98 },
      { cat: "metal", mat: "Lata de alumínio amassada", daysAgo: 4, conf: 0.95 },
      { cat: "reciclavel_sujo", mat: "Embalagem Tetra Pak", daysAgo: 3, conf: 0.90 },
      { cat: "papel", mat: "Jornal dobrado", daysAgo: 2, conf: 0.96 },
      { cat: "vidro", mat: "Frasco de vidro transparente", daysAgo: 1, conf: 0.97 },
      { cat: "plastico", mat: "Copo plástico descartável", daysAgo: 0, conf: 0.95 },
      { cat: "organico", mat: "Resto de fruta", daysAgo: 0, conf: 0.96 },
      { cat: "outros", mat: "Saco de lixo fechado", daysAgo: 0, conf: 0.98 },
    ];

    if (citizenIds.length > 0 && stationIds.length > 0) {
      const now = Date.now();
      const rowsToInsert = sampleDiscards.map((d, idx) => ({
        citizen_id: citizenIds[idx % citizenIds.length]!,
        station_id: stationIds[idx % stationIds.length]!,
        operator_id: context.userId,
        category: d.cat,
        material: d.mat,
        confidence: d.conf,
        destination: DEFAULT_DESTINATION_BY_CATEGORY[d.cat],
        points: DEFAULT_POINTS_BY_CATEGORY[d.cat],
        weight_kg: DEFAULT_WEIGHT_KG_BY_CATEGORY[d.cat],
        status: "confirmado",
        created_at: new Date(now - d.daysAgo * 86400000 - (idx * 3600000)).toISOString(),
      }));
      await supabaseAdmin.from("discards").insert(rowsToInsert);
    }

    return {
      ok: true,
      stations: stationIds.length,
      discards: sampleDiscards.length,
      telemetry: 7,
    };
  });

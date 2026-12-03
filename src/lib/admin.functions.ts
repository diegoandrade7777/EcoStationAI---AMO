/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed rows from joined views and external payloads */
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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

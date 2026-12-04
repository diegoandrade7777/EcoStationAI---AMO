/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed rows from joined views and external payloads */
import { createFileRoute } from "@tanstack/react-router";

const COMPARTMENTS = ["seco", "lava_seca", "bloqueado", "nao_reciclavel", "vidro"];

// Sensors POST { station_id, readings: [{ compartment, fill_percent, recorded_at? }] }
// with header "Authorization: Bearer <TELEMETRY_INGEST_TOKEN>".
export const Route = createFileRoute("/api/public/telemetry")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = process.env["TELEMETRY_INGEST_TOKEN"];
        if (!token) return Response.json({ error: "Telemetria não configurada" }, { status: 503 });
        if (request.headers.get("authorization") !== `Bearer ${token}`)
          return Response.json({ error: "Não autorizado" }, { status: 401 });
        let body: any;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "JSON inválido" }, { status: 400 });
        }
        const stationId = body?.station_id;
        const readings = Array.isArray(body?.readings) ? body.readings : [];
        if (typeof stationId !== "string" || readings.length === 0 || readings.length > 50)
          return Response.json({ error: "Dados inválidos" }, { status: 400 });
        const rows = [];
        for (const r of readings) {
          const fill = Number(r?.fill_percent);
          if (
            !COMPARTMENTS.includes(r?.compartment) ||
            !Number.isFinite(fill) ||
            fill < 0 ||
            fill > 100
          )
            return Response.json({ error: "Leitura inválida" }, { status: 400 });
          rows.push({
            station_id: stationId,
            compartment: r.compartment,
            fill_percent: fill,
            ...(typeof r.recorded_at === "string" ? { recorded_at: r.recorded_at } : {}),
          });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error } = await supabaseAdmin.from("telemetry_readings").insert(rows);
        if (error) return Response.json({ error: "Falha ao gravar" }, { status: 400 });
        return Response.json({ ok: true, inserted: rows.length });
      },
    },
  },
});


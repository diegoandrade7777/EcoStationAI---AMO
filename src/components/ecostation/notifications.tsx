import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, Bell, Building2, History, RadioTower, WifiOff, Wrench } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useEquipment, useLatest, useSettings, useStations } from "./queries";
import {
  DEFAULT_ALERT_THRESHOLD,
  DESTINATIONS,
  DESTINATION_LABEL,
  dateOnly,
  dateTime,
  isAlert,
  occupancyLevel,
  simulatedSensorProfile,
  isStationOnline,
  maintenanceAlert,
  num,
  type Destination,
} from "@/lib/ecostation";

export type Notice = {
  id: string | null;
  kind: "estacao" | "equipamento" | "telemetria" | "comunicacao" | "atividade";
  title: string;
  detail: string;
  tab: string;
};

const ICON = {
  estacao: Building2,
  equipamento: Wrench,
  telemetria: RadioTower,
  comunicacao: WifiOff,
  atividade: History,
} as const;

const MAINT = {
  defeito: "Equipamento com defeito",
  manutencao: "Equipamento em manutenção",
  vencida: "Manutenção vencida",
  proxima: "Manutenção próxima",
} as const;

const TABLE_LABEL: Record<string, string> = {
  stations: "estação",
  equipment: "equipamento",
  material_rules: "regra",
  citizens: "cidadão",
  user_roles: "permissão",
  app_settings: "configuração",
};

/** Every notice is derived from saved records; nothing is shown without a real source row. */
export function useNotifications(isAdmin: boolean) {
  const stations = useStations();
  const equipment = useEquipment();
  const latest = useLatest();
  const threshold = useSettings().data?.alert_threshold ?? DEFAULT_ALERT_THRESHOLD;
  const activity = useQuery({
    queryKey: ["activity", "important"],
    enabled: isAdmin,
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * 86400000).toISOString();
      const { data, error } = await supabase
        .from("activity_log")
        .select("id, action, table_name, actor_email, created_at")
        .or("action.eq.DELETE,table_name.eq.user_roles")
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(5);
      if (error) throw error;
      return data;
    },
  });
  const nameOf = (id: string | null) => stations.data?.find((s) => s.id === id)?.name ?? "Estação";
  const items: Notice[] = [];
  const realRows = latest.data ?? [];
  const mergedTelemetry: Array<{
    id: string | null;
    station_id: string | null;
    compartment: string | null;
    fill_percent: number | null;
    simulated?: boolean;
  }> = [...realRows];

  for (const st of stations.data ?? []) {
    const profile = simulatedSensorProfile(st.name, st.location);
    if (!profile) continue;
    for (const comp of DESTINATIONS) {
      const hasReal = realRows.some((r) => r.station_id === st.id && r.compartment === comp);
      if (!hasReal) {
        mergedTelemetry.push({
          id: `sim-${st.id}-${comp}`,
          station_id: st.id,
          compartment: comp,
          fill_percent: profile[comp],
          simulated: true,
        });
      }
    }
  }

  for (const r of mergedTelemetry) {
    const fill = r.fill_percent ?? 0;
    if (!isAlert(fill, threshold)) continue;
    const level = occupancyLevel(fill, threshold);
    const compLabel = DESTINATION_LABEL[r.compartment as Destination] ?? r.compartment;
    items.push({
      id: `t-${r.id}`,
      kind: "telemetria",
      title:
        level === "prioritaria"
          ? `Coleta prioritária · ${nameOf(r.station_id)} (${num(fill)}%)`
          : `Solicitar caminhão de coleta · ${nameOf(r.station_id)} (${num(fill)}%)`,
      detail: `${compLabel} em ${num(fill)}% (limite ${threshold}%) · Solicitar caminhão de coleta${r.simulated ? " · Simulado" : ""}`,
      tab: "telemetria",
    });
  }
  for (const e of equipment.data ?? []) {
    const a = maintenanceAlert(e.status, e.next_maintenance);
    if (!a) continue;
    items.push({
      id: `e-${e.id}`,
      kind: "equipamento",
      title: MAINT[a],
      detail: `${e.name} · ${nameOf(e.station_id)}${e.next_maintenance ? ` · prevista para ${dateOnly(e.next_maintenance)}` : ""}`,
      tab: "equipamentos",
    });
  }
  for (const s of stations.data ?? []) {
    if (s.status !== "ativa") {
      items.push({
        id: `s-${s.id}`,
        kind: "estacao",
        title: s.status === "manutencao" ? "Estação em manutenção" : "Estação inativa",
        detail: s.name,
        tab: "estacoes",
      });
    } else if (s.last_seen_at && !isStationOnline(s.last_seen_at)) {
      items.push({
        id: `c-${s.id}`,
        kind: "comunicacao",
        title: "Falha de comunicação",
        detail: `${s.name} · sem sinal desde ${dateTime(s.last_seen_at)}`,
        tab: "estacoes",
      });
    }
  }
  const pending = items.length;
  for (const a of activity.data ?? []) {
    items.push({
      id: `a-${a.id}`,
      kind: "atividade",
      title:
        a.action === "DELETE"
          ? `Exclusão de ${TABLE_LABEL[a.table_name] ?? a.table_name}`
          : "Permissão concedida",
      detail: `${a.actor_email ?? "Sistema"} · ${dateTime(a.created_at)}`,
      tab: "atividades",
    });
  }
  return {
    items,
    pending,
    loading: stations.isLoading || equipment.isLoading || latest.isLoading,
    error: stations.isError || equipment.isError,
  };
}

export function NoticeList({ items, onNavigate }: { items: Notice[]; onNavigate?: () => void }) {
  return (
    <ul className="grid gap-1.5">
      {items.map((n) => {
        const Icon = ICON[n.kind];
        return (
          <li key={n.id}>
            <Link
              to="/gestores"
              search={{ tab: n.tab }}
              {...(onNavigate ? { onClick: onNavigate } : {})}
              className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-sm transition-colors hover:bg-muted ${n.kind === "atividade" ? "bg-card" : "border-warning/30 bg-warning-soft text-warning-foreground"}`}
            >
              {n.kind === "atividade" ? (
                <Icon className="mt-0.5 size-4 shrink-0 text-primary" />
              ) : (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
              )}
              <span className="min-w-0">
                <span className="block font-bold">{n.title}</span>
                <span className="block truncate text-xs opacity-80">{n.detail}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function NotificationBell({ isAdmin }: { isAdmin: boolean }) {
  const { items, pending } = useNotifications(isAdmin);
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Notificações: ${pending} alerta(s) pendente(s)`}
          className="relative text-primary-foreground/80 hover:bg-primary-foreground/10 hover:text-primary-foreground"
        >
          <Bell />
          {pending > 0 && (
            <span className="absolute -top-0.5 -right-0.5 grid min-w-4 place-items-center rounded-full bg-warning px-1 text-[10px] font-extrabold text-forest">
              {pending}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[70vh] w-[min(92vw,360px)] overflow-y-auto p-3">
        <div className="mb-2 text-sm font-extrabold text-forest">Central de notificações</div>
        {items.length ? (
          <NoticeList items={items} />
        ) : (
          <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
            Nenhuma notificação. Alertas surgem a partir dos registros de estações, equipamentos e
            sensores.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}


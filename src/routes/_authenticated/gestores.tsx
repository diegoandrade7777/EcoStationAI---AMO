/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed rows from joined views */
import { RewardsManager } from "@/components/ecostation/rewards-manager";
import { useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Activity,
  AlertTriangle,
  Award,
  Banknote,
  Bell,
  Building2,
  CircleDollarSign,
  Download,
  Gauge,
  Gift,
  History,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Map as MapIcon,
  MapPin,
  RadioTower,
  Route as RouteIcon,
  Scale,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  UsersRound,
  Wrench,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Kpi, Panel, Empty } from "@/components/ecostation/kpi";
import { PageHeader } from "@/components/ecostation/page-header";
import { DiscardTable, useStats } from "@/components/ecostation/data";
import {
  dbError,
  downloadFile,
  useEquipment,
  useLatest,
  useSettings,
  useStations,
} from "@/components/ecostation/queries";
import {
  StationDetails,
  StationForm,
  StationsManager,
  statusVariant,
} from "@/components/ecostation/stations-manager";
import { StationMap } from "@/components/ecostation/station-map";
import { EquipmentManager } from "@/components/ecostation/equipment-manager";
import { CitizensManager } from "@/components/ecostation/citizens-manager";
import { RulesManager } from "@/components/ecostation/rules-manager";
import { ActivityLog } from "@/components/ecostation/activity-log";
import { NoticeList, useNotifications } from "@/components/ecostation/notifications";
import { listAccounts, seedSymposiumData } from "@/lib/admin.functions";
import { reportDiscards } from "@/lib/analytics";
import {
  DEFAULT_ALERT_THRESHOLD,
  DESTINATION_LABEL,
  STATION_STATUS_LABEL,
  brl,
  categoryLabel,
  dateTime,
  isAlert,
  num,
  pageHead,
  revenue,
  toCsv,
  validCoords,
  type Destination,
} from "@/lib/ecostation";

const TABS = [
  { id: "visao", label: "Visão geral", icon: LayoutDashboard, admin: false },
  { id: "estacoes", label: "Estações", icon: Building2, admin: false },
  { id: "mapa", label: "Mapa", icon: MapIcon, admin: false },
  { id: "equipamentos", label: "Equipamentos", icon: Wrench, admin: false },
  { id: "telemetria", label: "Telemetria", icon: RadioTower, admin: false },
  { id: "cidadaos", label: "Cidadãos", icon: UsersRound, admin: false },
  { id: "descartes", label: "Descartes", icon: ScrollText, admin: false },
  { id: "destino", label: "Destino e receita", icon: CircleDollarSign, admin: false },
  { id: "regras", label: "Regras", icon: SlidersHorizontal, admin: true },
  { id: "recompensas", label: "Recompensas", icon: Gift, admin: true },
  { id: "permissoes", label: "Permissões", icon: KeyRound, admin: true },
  { id: "atividades", label: "Atividades", icon: History, admin: true },
] as const;

export const Route = createFileRoute("/_authenticated/gestores")({
  beforeLoad: ({ context }) => {
    if (!context.isAdmin) throw redirect({ to: "/totem" });
  },
  head: () =>
    pageHead(
      "Área dos gestores",
      "Estações, mapa, equipamentos, cidadãos, regras, permissões e histórico de atividades.",
    ),
  validateSearch: (s: Record<string, unknown>): { tab?: string } =>
    typeof s["tab"] === "string" && TABS.some((t) => t.id === s["tab"]) ? { tab: s["tab"] } : {},
  component: Gestores,
});

function Gestores() {
  const { isAdmin, user } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const visible = TABS.filter((t) => isAdmin || !t.admin);
  const tab = visible.some((t) => t.id === search.tab) ? (search.tab ?? "visao") : "visao";
  const go = (t: string) =>
    void navigate({ search: t === "visao" ? {} : { tab: t }, replace: true });

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Administração e controle"
        title="Área dos Gestores"
        description="Estações, equipamentos, cidadãos, regras e permissões em um único centro de controle."
        icon={ShieldCheck}
        tone="gestores"
        action={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && <SeedDataButton />}
          <Badge variant={isAdmin ? "lime" : "tech"} className="gap-1.5 px-3 py-1.5">
            {isAdmin ? <ShieldCheck className="size-3.5" /> : <UsersRound className="size-3.5" />}
            {isAdmin ? "Acesso de administrador" : "Acesso de operador"}
          </Badge>
          </div>
        }
      />
      <Tabs value={tab} onValueChange={go} className="space-y-2">
        <TabsList className="flex h-auto max-w-full flex-wrap justify-start gap-1 rounded-xl border bg-card p-1.5 shadow-xs">
          {visible.map((t) => (
            <TabsTrigger key={t.id} value={t.id}>
              <t.icon /> {t.label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="visao" className="mt-3">
          <Overview isAdmin={isAdmin} go={go} />
        </TabsContent>
        <TabsContent value="estacoes" className="mt-3">
          <StationsManager isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="mapa" className="mt-3">
          <MapTab isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="equipamentos" className="mt-3">
          <EquipmentManager isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="telemetria" className="mt-3">
          <Telemetry isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="cidadaos" className="mt-3">
          <CitizensManager isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="descartes" className="mt-3">
          <Discards />
        </TabsContent>
        <TabsContent value="destino" className="mt-3">
          <Finance />
        </TabsContent>
        {isAdmin && (
          <>
            <TabsContent value="recompensas" className="mt-3">
  <RewardsManager />
</TabsContent>
            <TabsContent value="regras" className="mt-3">
              <RulesManager />
            </TabsContent>
            <TabsContent value="permissoes" className="mt-3">
              <Permissions selfId={user.id} />
            </TabsContent>
            <TabsContent value="atividades" className="mt-3">
              <ActivityLog />
            </TabsContent>
          </>
        )}
      </Tabs>
    </div>
  );
}

function Overview({ isAdmin, go }: { isAdmin: boolean; go: (t: string) => void }) {
  const stations = useStations();
  const equipment = useEquipment();
  const notices = useNotifications(isAdmin);
  const recent = useQuery({
    queryKey: ["discards", "latest"],
    refetchInterval: 30000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("discards")
        .select("*, citizens(name)")
        .order("created_at", { ascending: false })
        .limit(8);
      if (error) throw error;
      return data;
    },
  });
  const st = stations.data ?? [];
  const eq = equipment.data ?? [];
  const cards = [
    {
      tab: "estacoes",
      icon: Building2,
      label: "Estações funcionando",
      value: st.filter((s) => s.status === "ativa").length,
      tone: "green" as const,
      hint: `${num(st.length)} cadastrada(s)`,
    },
    {
      tab: "estacoes",
      icon: AlertTriangle,
      label: "Estações com problemas",
      value: st.filter((s) => s.status !== "ativa").length,
      tone: "orange" as const,
      hint: "Inativas ou em manutenção",
    },
    {
      tab: "equipamentos",
      icon: Wrench,
      label: "Equipamentos em manutenção",
      value: eq.filter((e) => e.status === "manutencao").length,
      tone: "tech" as const,
      hint: `${num(eq.length)} cadastrado(s)`,
    },
    {
      tab: "visao",
      icon: Bell,
      label: "Alertas pendentes",
      value: notices.pending,
      tone: "orange" as const,
      hint: "Estações, equipamentos e sensores",
    },
  ];
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => go(c.tab)}
            className="rounded-xl text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            aria-label={`${c.label}: ${c.value}`}
          >
            <Kpi
              icon={c.icon}
              label={c.label}
              value={stations.isLoading ? "…" : num(c.value)}
              hint={c.hint}
              tone={c.tone}
            />
          </button>
        ))}
      </div>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <Panel
          title={`Central de notificações · ${notices.items.length}`}
          icon={Bell}
          tone="warning"
        >
          {notices.loading ? (
            <Empty>
              <Loader2 className="mx-auto size-5 animate-spin" />
            </Empty>
          ) : notices.error ? (
            <Empty>Não foi possível carregar as notificações.</Empty>
          ) : !notices.items.length ? (
            <Empty>Nenhum alerta pendente.</Empty>
          ) : (
            <NoticeList items={notices.items} />
          )}
        </Panel>
        <Panel
          title="Últimas operações realizadas"
          icon={ScrollText}
          contentClassName="p-0 sm:p-4"
          action={
            <Button size="sm" variant="outline" onClick={() => go("descartes")}>
              Ver todas
            </Button>
          }
        >
          {recent.isLoading ? (
            <Empty>
              <Loader2 className="mx-auto size-5 animate-spin" />
            </Empty>
          ) : !recent.data?.length ? (
            <Empty>Nenhuma operação registrada.</Empty>
          ) : (
            <DiscardTable rows={recent.data} />
          )}
        </Panel>
      </div>
    </div>
  );
}

function MapTab({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const stations = useStations();
  const [viewing, setViewing] = useState<string | null>(null);
  const [editing, setEditing] = useState<Tables<"stations"> | null>(null);
  const all = stations.data ?? [];
  const mapped = all.filter((s) => validCoords(s.latitude, s.longitude));
  const unmapped = all.filter((s) => !validCoords(s.latitude, s.longitude));
  return (
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Panel
        title={`Mapa das estações · ${mapped.length} localizada(s)`}
        icon={MapIcon}
        tone="green"
      >
        <div className="mb-2 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" /> Ativa
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-warning" /> Manutenção
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-muted-foreground/60" /> Inativa
          </span>
          <span>Clique em um ponto para ver os detalhes.</span>
        </div>
        {stations.isLoading ? (
          <Empty>
            <Loader2 className="mx-auto size-5 animate-spin" />
          </Empty>
        ) : !all.length ? (
          <Empty>Nenhuma estação cadastrada.</Empty>
        ) : !mapped.length ? (
          <Empty>
            Nenhuma estação tem coordenadas cadastradas. Defina a localização para exibi-la no mapa.
          </Empty>
        ) : (
          <StationMap stations={mapped} onSelect={setViewing} />
        )}
      </Panel>
      <Panel title="Estações" icon={MapPin} tone="lime">
        {!all.length ? (
          <Empty>Nenhuma estação cadastrada.</Empty>
        ) : (
          <ul className="grid gap-2">
            {[...mapped, ...unmapped].map((s) => (
              <li key={s.id} className="rounded-lg border p-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    className="min-w-0 truncate text-left font-semibold text-forest hover:underline"
                    onClick={() => setViewing(s.id)}
                  >
                    {s.name}
                  </button>
                  <Badge variant={statusVariant(s.status)}>
                    {STATION_STATUS_LABEL[s.status] ?? s.status}
                  </Badge>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="truncate">
                    {validCoords(s.latitude, s.longitude)
                      ? `${num(s.latitude ?? 0, 5)}, ${num(s.longitude ?? 0, 5)}`
                      : "Sem coordenadas"}
                  </span>
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7"
                      onClick={() => setEditing(s)}
                    >
                      {validCoords(s.latitude, s.longitude) ? "Atualizar local" : "Definir local"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <StationDetails
        id={viewing}
        onClose={() => setViewing(null)}
        onEdit={
          isAdmin
            ? (s) => {
                setViewing(null);
                setEditing(s);
              }
            : undefined
        }
      />
      {editing && (
        <StationForm
          station={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            void qc.invalidateQueries({ queryKey: ["stations"] });
            void qc.invalidateQueries({ queryKey: ["activity"] });
          }}
        />
      )}
    </div>
  );
}

function Finance() {
  const stats = useStats();
  const citizens = useQuery({
    queryKey: ["citizens", "usage"],
    queryFn: async () =>
      (await supabase.from("citizen_balances").select("discard_count").limit(5000)).data ?? [],
  });
  const s = stats.data ?? [];
  const weights = s.filter((r) => r.weight_kg != null);
  const revs = s
    .map((r) => revenue(r.weight_kg, r.price_per_kg))
    .filter((v): v is number => v != null);
  const c = citizens.data ?? [];
  const active = c.filter((x) => (x.discard_count ?? 0) > 0).length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          icon={Banknote}
          label="Valor arrecadado"
          value={revs.length ? brl(revs.reduce((a, b) => a + b, 0)) : "—"}
          hint={revs.length ? undefined : "Sem pesagem e preço configurados"}
          tone="lime"
        />
        <Kpi
          icon={Scale}
          label="Peso total"
          value={
            weights.length
              ? `${num(
                  weights.reduce((a, r) => a + (r.weight_kg ?? 0), 0),
                  1,
                )} kg`
              : "—"
          }
          hint={weights.length ? undefined : "Sem pesagem registrada"}
          tone="green"
        />
        <Kpi
          icon={Gauge}
          label="Taxa de utilização"
          value={c.length ? `${num((active / c.length) * 100, 0)}%` : "—"}
          hint="Cidadãos cadastrados com descartes"
          tone="tech"
        />
        <Kpi
          icon={Award}
          label="Pontos distribuídos"
          value={num(s.reduce((a, r) => a + (r.points ?? 0), 0))}
          tone="orange"
        />
      </div>
      <Destinations rows={s} />
    </div>
  );
}

function Discards() {
  const [exporting, setExporting] = useState(false);
  const q = useQuery({
    queryKey: ["discards", "all"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("discards")
        .select("*, citizens(name, ra)")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return data;
    },
  });
  async function exportCsv() {
    setExporting(true);
    try {
      const rows = await reportDiscards({});
      downloadFile(
        `descartes-${new Date().toISOString().slice(0, 10)}.csv`,
        toCsv(
          rows.map((d) => ({
            data: d.created_at,
            ra: d.citizens?.ra ?? "",
            usuario: d.citizens?.name ?? "",
            estacao: d.stations?.name ?? "",
            material: d.material,
            categoria: d.category,
            confianca: d.confidence,
            destino: d.destination,
            pontos: d.points,
            peso_kg: d.weight_kg,
            status: d.status,
          })),
        ),
      );
      toast.success(`${num(rows.length)} descarte(s) exportado(s).`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível exportar.");
    } finally {
      setExporting(false);
    }
  }
  return (
    <Panel
      title="Consulta de descartes · 200 mais recentes"
      icon={ScrollText}
      contentClassName="p-0 sm:p-4"
      action={
        <Button
          size="sm"
          variant="outline"
          disabled={!q.data?.length || exporting}
          onClick={exportCsv}
        >
          {exporting ? <Loader2 className="animate-spin" /> : <Download />} Exportar todos em CSV
        </Button>
      }
    >
      {q.isLoading ? (
        <Empty>
          <Loader2 className="mx-auto size-5 animate-spin" />
        </Empty>
      ) : q.isError ? (
        <Empty>Não foi possível carregar os descartes.</Empty>
      ) : !q.data?.length ? (
        <Empty>Nenhum descarte registrado.</Empty>
      ) : (
        <DiscardTable rows={q.data} />
      )}
    </Panel>
  );
}

function Permissions({ selfId }: { selfId: string }) {
  const qc = useQueryClient();
  const fn = useServerFn(listAccounts);
  const q = useQuery({ queryKey: ["accounts"], queryFn: () => fn() });
  const [revoking, setRevoking] = useState<{
    id: string;
    email: string;
    role: "admin" | "operador";
  } | null>(null);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["accounts"] });
    void qc.invalidateQueries({ queryKey: ["activity"] });
  };
  async function grant(userId: string, role: "admin" | "operador") {
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) return void toast.error(dbError(error));
    toast.success("Permissão concedida.");
    refresh();
  }
  async function revoke() {
    if (!revoking) return;
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", revoking.id)
      .eq("role", revoking.role);
    if (error) return void toast.error(dbError(error));
    toast.success("Permissão removida.");
    setRevoking(null);
    refresh();
  }
  return (
    <Panel title="Contas da equipe e permissões" icon={KeyRound} tone="lime">
      {q.isLoading ? (
        <Empty>
          <Loader2 className="mx-auto size-5 animate-spin" />
        </Empty>
      ) : q.isError ? (
        <Empty>Não foi possível carregar as contas.</Empty>
      ) : !q.data?.length ? (
        <Empty>Nenhuma conta cadastrada.</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>E-mail</TableHead>
              <TableHead>Criada em</TableHead>
              <TableHead>Papéis</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {q.data.map((u) => (
              <TableRow key={u.id}>
                <TableCell>{u.email}</TableCell>
                <TableCell className="whitespace-nowrap">{dateTime(u.createdAt)}</TableCell>
                <TableCell className="space-x-1">
                  {u.roles.length ? (
                    u.roles.map((r) => <Badge key={r}>{r}</Badge>)
                  ) : (
                    <span className="text-xs text-muted-foreground">sem acesso</span>
                  )}
                </TableCell>
                <TableCell className="space-x-1 text-right whitespace-nowrap">
                  {(["operador", "admin"] as const).map((r) =>
                    u.roles.includes(r) ? (
                      <Button
                        key={r}
                        size="sm"
                        variant="ghost"
                        disabled={u.id === selfId && r === "admin"}
                        title={
                          u.id === selfId && r === "admin"
                            ? "Você não pode remover seu próprio acesso de administrador"
                            : undefined
                        }
                        onClick={() => setRevoking({ id: u.id, email: u.email, role: r })}
                      >
                        Remover {r}
                      </Button>
                    ) : (
                      <Button key={r} size="sm" variant="outline" onClick={() => grant(u.id, r)}>
                        Tornar {r}
                      </Button>
                    ),
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <AlertDialog open={!!revoking} onOpenChange={(o) => !o && setRevoking(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover o papel de {revoking?.role}?</AlertDialogTitle>
            <AlertDialogDescription>
              {revoking?.email} perderá as funções deste papel imediatamente.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void revoke()}>Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

function Telemetry({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const settings = useSettings();
  const threshold = settings.data?.alert_threshold ?? DEFAULT_ALERT_THRESHOLD;
  const [t, setT] = useState<string>("");
  const latest = useLatest();
  const stations = useQuery({
    queryKey: ["stations"],
    queryFn: async () => (await supabase.from("stations").select("*").order("name")).data ?? [],
  });
  const history = useQuery({
    queryKey: ["telemetry-history"],
    queryFn: async () =>
      (
        await supabase
          .from("telemetry_readings")
          .select("*")
          .order("recorded_at", { ascending: false })
          .limit(100)
      ).data ?? [],
  });
  const nameOf = (id: string | null) => stations.data?.find((s) => s.id === id)?.name ?? "—";
  const alerts = (latest.data ?? []).filter((r) => isAlert(r.fill_percent ?? 0, threshold));
  async function saveT() {
    const v = Number(t);
    if (!Number.isInteger(v) || v < 1 || v > 100)
      return void toast.error("Informe um valor entre 1 e 100.");
    const { error } = await supabase
      .from("app_settings")
      .update({ alert_threshold: v, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) toast.error(error.message);
    else {
      toast.success("Limite atualizado.");
      qc.invalidateQueries({ queryKey: ["settings"] });
    }
  }
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel
        title={`Alertas de ocupação · limite ${threshold}%`}
        icon={AlertTriangle}
        tone="warning"
        action={
          isAdmin ? (
            <div className="flex gap-1">
              <Input
                className="h-8 w-16"
                placeholder={String(threshold)}
                value={t}
                onChange={(e) => setT(e.target.value)}
              />
              <Button size="sm" variant="outline" onClick={saveT}>
                Salvar
              </Button>
            </div>
          ) : undefined
        }
      >
        {!alerts.length ? (
          <Empty>Nenhum alerta. Alertas surgem apenas com leituras reais dos sensores.</Empty>
        ) : (
          alerts.map((a) => (
            <div
              key={a.id}
              className="mb-2 flex items-center gap-2 rounded-lg border border-warning/30 bg-warning-soft p-3 text-sm text-warning-foreground"
            >
              <AlertTriangle className="size-4 shrink-0" />
              <span className="font-semibold">{nameOf(a.station_id)}</span> ·{" "}
              {DESTINATION_LABEL[a.compartment as Destination]} · {num(a.fill_percent ?? 0)}%
            </div>
          ))
        )}
        <p className="mt-3 text-[11px] text-muted-foreground">
          Sensores enviam leituras para <code>/api/public/telemetry</code> com o token de
          telemetria.
        </p>
      </Panel>
      <Panel title="Histórico de telemetria" icon={Activity} tone="tech" className="lg:col-span-2">
        {!history.data?.length ? (
          <Empty>Nenhuma leitura recebida dos sensores.</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Data</TableHead>
                <TableHead>Estação</TableHead>
                <TableHead>Compartimento</TableHead>
                <TableHead className="text-right">Ocupação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.data.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{dateTime(r.recorded_at)}</TableCell>
                  <TableCell>{nameOf(r.station_id)}</TableCell>
                  <TableCell>{DESTINATION_LABEL[r.compartment as Destination]}</TableCell>
                  <TableCell
                    className={`text-right font-bold tabular-nums ${isAlert(r.fill_percent, threshold) ? "text-warning-foreground" : "text-primary"}`}
                  >
                    {num(r.fill_percent)}%
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </div>
  );
}

function SeedDataButton() {
  const qc = useQueryClient();
  const seedFn = useServerFn(seedSymposiumData);
  const [busy, setBusy] = useState(false);

  async function runSeed() {
    setBusy(true);
    try {
      const res = await seedFn();
      toast.success(
        `Carga aplicada: ${res.stations} estações, ${res.discards} descartes e ${res.telemetry} leituras de telemetria!`,
      );
      void qc.invalidateQueries();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao gerar carga de dados.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => void runSeed()}>
      {busy ? <Loader2 className="animate-spin" /> : <RadioTower className="size-3.5" />}
      {busy ? "Gerando carga…" : "Gerar carga de dados"}
    </Button>
  );
}

function Destinations({ rows }: { rows: any[] }) {
  const destCounts = useQuery({
    queryKey: ["discards", "destination-counts"],
    queryFn: async () => {
      const { data } = await supabase.from("discards").select("destination").limit(5000);
      const counts: Record<string, number> = {
        seco: 0,
        lava_seca: 0,
        vidro: 0,
        bloqueado: 0,
        nao_reciclavel: 0,
      };
      for (const item of data ?? []) {
        const d = item.destination;
        if (d) counts[d] = (counts[d] ?? 0) + 1;
      }
      return counts;
    },
  });
  const counts = destCounts.data ?? {
    seco: 0,
    lava_seca: 0,
    vidro: 0,
    bloqueado: 0,
    nao_reciclavel: 0,
  };
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel title="Destino dos resíduos" icon={RouteIcon} tone="tech">
        {(["seco", "lava_seca", "vidro", "bloqueado", "nao_reciclavel"] as const).map((d) => (
          <div key={d} className="flex justify-between border-b py-2 text-sm last:border-0">
            <span>{DESTINATION_LABEL[d]}</span>
            <span className="font-bold">{num(counts[d] ?? 0)}</span>
          </div>
        ))}
      </Panel>
      <Panel
        title="Receita por material"
        icon={CircleDollarSign}
        tone="green"
        className="lg:col-span-2"
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Categoria</TableHead>
              <TableHead className="text-right">Peso</TableHead>
              <TableHead className="text-right">Preço/kg</TableHead>
              <TableHead className="text-right">Valor</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const v = revenue(r.weight_kg, r.price_per_kg);
              return (
                <TableRow key={r.category}>
                  <TableCell>{categoryLabel(r.category)}</TableCell>
                  <TableCell className="text-right">
                    {r.weight_kg != null ? `${num(r.weight_kg, 2)} kg` : "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    {r.price_per_kg != null ? brl(r.price_per_kg) : "—"}
                  </TableCell>
                  <TableCell className="text-right">{v != null ? brl(v) : "—"}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Panel>
    </div>
  );
}

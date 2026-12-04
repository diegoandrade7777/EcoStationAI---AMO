/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed rows from joined views */
import { RewardsManager } from "@/components/ecostation/rewards-manager";
import { useEffect, useMemo, useState } from "react";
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
  CheckCircle2,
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
  RotateCcw,
  Route as RouteIcon,
  Save,
  Scale,
  ScrollText,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Truck,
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
  CATEGORIES,
  DEFAULT_ALERT_THRESHOLD,
  DEFAULT_PRICE_PER_KG_BY_CATEGORY,
  DEFAULT_WEIGHT_KG_BY_CATEGORY,
  DESTINATIONS,
  DESTINATION_LABEL,
  STATION_STATUS_LABEL,
  brl,
  categoryLabel,
  dateTime,
  isAlert,
  OCCUPANCY_LABEL,
  num,
  occupancyLevel,
  simulatedSensorProfile,
  pageHead,
  revenue,
  toCsv,
  validCoords,
  type Destination,
  type OccupancyLevel,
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
          <Finance isAdmin={isAdmin} />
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

const FINANCE_OVERRIDES_KEY = "ecostation:finance-overrides:v1";

type CategoryFinanceOverride = {
  weight?: string;
  price?: string;
};

export type CategoryFinanceRow = {
  category: string;
  discard_count: number;
  weight_kg: number | null;
  price_per_kg: number | null;
  weightInput: string;
  priceInput: string;
};

function parseDecimalInput(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

function Finance({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const stats = useStats();
  const rules = useQuery({
    queryKey: ["rules"],
    queryFn: async () => (await supabase.from("material_rules").select("*")).data ?? [],
  });
  const citizens = useQuery({
    queryKey: ["citizens", "usage"],
    queryFn: async () =>
      (await supabase.from("citizen_balances").select("discard_count").limit(5000)).data ?? [],
  });

  const [overrides, setOverrides] = useState<Record<string, CategoryFinanceOverride>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(FINANCE_OVERRIDES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, CategoryFinanceOverride>;
        if (parsed && typeof parsed === "object") setOverrides(parsed);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  const s = stats.data ?? [];
  const rulesList = rules.data ?? [];

  const categoryRows: CategoryFinanceRow[] = useMemo(() => {
    const known = new Set<string>(CATEGORIES);
    for (const r of s) if (r.category) known.add(r.category);
    return Array.from(known).map((cat) => {
      const stat = s.find((x) => x.category === cat);
      const rule = rulesList.find((x) => x.category === cat);
      const ov = overrides[cat];
      const dbWeight = stat?.weight_kg ?? null;
      const dbPrice = stat?.price_per_kg ?? rule?.price_per_kg ?? null;
      const weightInput =
        ov?.weight !== undefined ? ov.weight : dbWeight != null ? String(dbWeight) : "";
      const priceInput =
        ov?.price !== undefined ? ov.price : dbPrice != null ? String(dbPrice) : "";
      return {
        category: cat,
        discard_count: stat?.discard_count ?? 0,
        weight_kg: parseDecimalInput(weightInput),
        price_per_kg: parseDecimalInput(priceInput),
        weightInput,
        priceInput,
      };
    });
  }, [s, rulesList, overrides]);

  function updateField(cat: string, field: "weight" | "price", value: string) {
    setOverrides((prev) => ({
      ...prev,
      [cat]: { ...prev[cat], [field]: value },
    }));
  }

  function estimateFromDiscards() {
    const next: Record<string, CategoryFinanceOverride> = {};
    for (const row of categoryRows) {
      const cat = row.category as keyof typeof DEFAULT_WEIGHT_KG_BY_CATEGORY;
      const unitW = DEFAULT_WEIGHT_KG_BY_CATEGORY[cat] ?? 0.1;
      const defP = DEFAULT_PRICE_PER_KG_BY_CATEGORY[cat] ?? 0;
      const estimatedW = Math.round(row.discard_count * unitW * 100) / 100;
      next[row.category] = {
        weight: String(row.weight_kg ?? estimatedW),
        price: String(row.price_per_kg ?? defP),
      };
    }
    setOverrides(next);
    toast.info("Pesos e valores preenchidos com base nos descartes e tabela padrão. Clique em Salvar.");
  }

  function resetOverrides() {
    setOverrides({});
    try {
      window.localStorage.removeItem(FINANCE_OVERRIDES_KEY);
    } catch {
      // Ignore
    }
    toast.success("Valores restaurados para os registros do banco de dados.");
  }

  async function saveFinanceValues() {
    setSaving(true);
    try {
      try {
        window.localStorage.setItem(FINANCE_OVERRIDES_KEY, JSON.stringify(overrides));
      } catch {
        // Ignore storage write errors
      }
      if (isAdmin) {
        const now = new Date().toISOString();
        for (const row of categoryRows) {
          const ov = overrides[row.category];
          if (ov?.price !== undefined) {
            const parsedPrice = parseDecimalInput(ov.price);
            const hasRule = rulesList.some((r) => r.category === row.category);
            if (hasRule) {
              await supabase
                .from("material_rules")
                .update({ price_per_kg: parsedPrice, updated_at: now })
                .eq("category", row.category);
            }
          }
        }
        void qc.invalidateQueries({ queryKey: ["rules"] });
        void qc.invalidateQueries({ queryKey: ["category-stats"] });
      }
      toast.success("Pesos e valores por categoria salvos.");
    } finally {
      setSaving(false);
    }
  }

  const weights = categoryRows.filter((r) => r.weight_kg != null);
  const totalWeight = weights.reduce((a, r) => a + (r.weight_kg ?? 0), 0);
  const revs = categoryRows
    .map((r) => revenue(r.weight_kg, r.price_per_kg))
    .filter((v): v is number => v != null);
  const totalRevenue = revs.reduce((a, b) => a + b, 0);
  const c = citizens.data ?? [];
  const active = c.filter((x) => (x.discard_count ?? 0) > 0).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          icon={Banknote}
          label="Valor arrecadado"
          value={revs.length ? brl(totalRevenue) : "—"}
          hint={revs.length ? "Soma do peso × preço/kg por categoria" : "Defina peso e preço abaixo"}
          tone="lime"
        />
        <Kpi
          icon={Scale}
          label="Peso total"
          value={weights.length ? `${num(totalWeight, 2)} kg` : "—"}
          hint={weights.length ? "Soma dos pesos definidos" : "Defina o peso por categoria abaixo"}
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
      <Destinations
        rows={categoryRows}
        totalWeight={totalWeight}
        totalRevenue={totalRevenue}
        hasWeight={weights.length > 0}
        hasRevenue={revs.length > 0}
        saving={saving}
        onChangeField={updateField}
        onEstimate={estimateFromDiscards}
        onReset={resetOverrides}
        onSave={() => void saveFinanceValues()}
      />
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

const COLLECTION_REQUESTS_KEY = "ecostation:collection-requests:v1";

type CollectionRequest = {
  key: string;
  stationId: string;
  stationName: string;
  compartment: Destination;
  fillPercent: number;
  priority: boolean;
  requestedAt: string;
  status: "solicitada" | "concluida";
};

function Telemetry({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const settings = useSettings();
  const threshold = settings.data?.alert_threshold ?? DEFAULT_ALERT_THRESHOLD;
  const [t, setT] = useState<string>("");
  const [filter, setFilter] = useState<"todas" | OccupancyLevel>("todas");
  const [requests, setRequests] = useState<Record<string, CollectionRequest>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(COLLECTION_REQUESTS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, CollectionRequest>;
        if (parsed && typeof parsed === "object") setRequests(parsed);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  function persistRequests(next: Record<string, CollectionRequest>) {
    setRequests(next);
    try {
      window.localStorage.setItem(COLLECTION_REQUESTS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage write errors
    }
  }

  function requestCollection(bin: {
    key: string;
    stationId: string;
    stationName: string;
    compartment: Destination;
    fillPercent: number | null;
    level: OccupancyLevel;
  }) {
    const next: Record<string, CollectionRequest> = {
      ...requests,
      [bin.key]: {
        key: bin.key,
        stationId: bin.stationId,
        stationName: bin.stationName,
        compartment: bin.compartment,
        fillPercent: bin.fillPercent ?? 0,
        priority: bin.level === "prioritaria",
        requestedAt: new Date().toISOString(),
        status: "solicitada",
      },
    };
    persistRequests(next);
    toast.success(
      `Coleta solicitada para ${bin.stationName} (${DESTINATION_LABEL[bin.compartment]}).`,
    );
  }

  function completeCollection(key: string, stationName: string, compartment: Destination) {
    const cur = requests[key];
    if (!cur) return;
    const next: Record<string, CollectionRequest> = {
      ...requests,
      [key]: { ...cur, status: "concluida" },
    };
    persistRequests(next);
    toast.success(`Coleta concluída em ${stationName} (${DESTINATION_LABEL[compartment]}).`);
  }
  const latest = useLatest();
  const stations = useQuery({
    queryKey: ["stations"],
    refetchInterval: 30000,
    queryFn: async () => (await supabase.from("stations").select("*").order("name")).data ?? [],
  });
  const history = useQuery({
    queryKey: ["telemetry-history"],
    refetchInterval: 30000,
    queryFn: async () =>
      (
        await supabase
          .from("telemetry_readings")
          .select("*")
          .order("recorded_at", { ascending: false })
          .limit(100)
      ).data ?? [],
  });

  const stationsList = stations.data ?? [];
  const latestList = latest.data ?? [];
  const nameOf = (id: string | null) => stationsList.find((s) => s.id === id)?.name ?? "Estação";

  // Build unified bin monitoring list integrated with registered stations and real sensor readings.
  // For stations matching "térreo" or "teste" without physical sensor readings yet, simulate sensor data.
  const binSnapshots = useMemo(() => {
    const items: Array<{
      key: string;
      stationId: string;
      stationName: string;
      stationStatus: string;
      compartment: Destination;
      fillPercent: number | null;
      recordedAt: string | null;
      level: OccupancyLevel;
      simulated: boolean;
    }> = [];

    for (const st of stationsList) {
      const simProfile = simulatedSensorProfile(st.name, st.location);
      for (const comp of DESTINATIONS) {
        const reading = latestList.find(
          (r) => r.station_id === st.id && r.compartment === comp,
        );
        const simulated = !reading && simProfile != null;
        const fill = reading?.fill_percent ?? (simProfile ? simProfile[comp] : null);
        items.push({
          key: `${st.id}-${comp}`,
          stationId: st.id,
          stationName: st.name,
          stationStatus: st.status,
          compartment: comp,
          fillPercent: fill,
          recordedAt: reading?.recorded_at ?? (simulated ? new Date().toISOString() : null),
          level: occupancyLevel(fill, threshold),
          simulated,
        });
      }
    }

    // Sort priority collection first, then threshold reached, approaching, normal, no sensor
    const rank: Record<OccupancyLevel, number> = {
      prioritaria: 0,
      atingido: 1,
      proximo: 2,
      normal: 3,
      sem_leitura: 4,
    };
    return items.sort((a, b) => {
      const rDiff = rank[a.level] - rank[b.level];
      if (rDiff !== 0) return rDiff;
      return (b.fillPercent ?? -1) - (a.fillPercent ?? -1);
    });
  }, [stationsList, latestList, threshold]);

  const priorityBins = binSnapshots.filter((b) => b.level === "prioritaria");
  const reachedBins = binSnapshots.filter((b) => b.level === "atingido");
  const approachingBins = binSnapshots.filter((b) => b.level === "proximo");
  const collectionAlerts = binSnapshots.filter(
    (b) => b.level === "prioritaria" || b.level === "atingido",
  );
  const stationsWithSensors = new Set(binSnapshots.filter((b) => b.fillPercent != null).map((b) => b.stationId)).size;
  const visibleBins =
    filter === "todas" ? binSnapshots : binSnapshots.filter((b) => b.level === filter);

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
      void qc.invalidateQueries({ queryKey: ["settings"] });
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Kpi
          icon={Truck}
          label="Coleta prioritária (≥ 90%)"
          value={num(priorityBins.length)}
          hint={
            priorityBins.length
              ? "Risco de transbordamento · enviar caminhão já"
              : "Nenhuma lixeira em nível crítico"
          }
          tone="orange"
        />
        <Kpi
          icon={AlertTriangle}
          label={`Limite atingido (≥ ${threshold}%)`}
          value={num(collectionAlerts.length)}
          hint={
            collectionAlerts.length
              ? "Solicitar caminhão de coleta para estas estações"
              : "Todas abaixo do limite de coleta"
          }
          tone="lime"
        />
        <Kpi
          icon={Gauge}
          label={`Próximas do limite (${Math.max(0, threshold - 15)}%–${threshold - 1}%)`}
          value={num(approachingBins.length)}
          hint="Monitoramento preventivo"
          tone="tech"
        />
        <Kpi
          icon={RadioTower}
          label="Estações com sensores"
          value={`${stationsWithSensors}/${stationsList.length}`}
          hint="Atualização automática a cada 30s"
          tone="green"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel
          title={`Alertas automáticos de coleta · limite ${threshold}%`}
          icon={Truck}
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
          {!collectionAlerts.length ? (
            <Empty>
              Nenhum alerta ativo. Quando uma lixeira atingir {threshold}% via sensor, o alerta de
              solicitação de caminhão aparecerá aqui automaticamente.
            </Empty>
          ) : (
            <div className="space-y-2">
              {collectionAlerts.map((a) => {
                const isPriority = a.level === "prioritaria";
                return (
                  <div
                    key={a.key}
                    className={`rounded-lg border p-3 text-sm ${
                      isPriority
                        ? "border-destructive/40 bg-destructive/10 text-destructive"
                        : "border-warning/40 bg-warning-soft text-warning-foreground"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-bold">
                        <AlertTriangle className="size-4 shrink-0" />
                        {a.stationName}
                      </span>
                      <Badge variant={isPriority ? "destructive" : "warning"}>
                        {isPriority ? "Coleta prioritária" : "Solicitar caminhão"}
                      </Badge>
                    </div>
                    <div className="mt-1 text-xs opacity-90">
                      {DESTINATION_LABEL[a.compartment]} · Ocupação em{" "}
                      <strong>{num(a.fillPercent ?? 0)}%</strong> (limite {threshold}%)
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      {requests[a.key]?.status === "solicitada" ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold">
                            <CheckCircle2 className="size-3.5 shrink-0" />
                            Coleta solicitada em {dateTime(requests[a.key]!.requestedAt)}
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 px-2.5 text-xs"
                            onClick={() => completeCollection(a.key, a.stationName, a.compartment)}
                          >
                            Marcar concluída
                          </Button>
                        </>
                      ) : (
                        <>
                          <span className="flex items-center gap-1 text-xs font-semibold">
                            <Truck className="size-3.5 shrink-0" />
                            Necessário solicitar caminhão de coleta.
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            variant={isPriority ? "destructive" : "default"}
                            className="h-7 px-2.5 text-xs"
                            onClick={() => requestCollection(a)}
                          >
                            <Truck className="size-3.5" /> Solicitar coleta
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          <div className="mt-3 rounded-lg border border-dashed bg-muted/30 p-2.5 text-[11px] text-muted-foreground">
            <strong>Integração de sensores físicos:</strong> envie leituras JSON para{" "}
            <code>POST /api/public/telemetry</code> com <code>station_id</code>,{" "}
            <code>compartment</code> e <code>fill_percent</code> (0–100) usando o token de
            telemetria.
          </div>
        </Panel>

        <Panel
          title="Monitoramento automático das lixeiras por estação"
          icon={RadioTower}
          tone="tech"
          className="lg:col-span-2"
        >
          <div className="mb-3 flex flex-wrap gap-1.5">
            {(
              [
                ["todas", `Todas (${binSnapshots.length})`],
                ["prioritaria", `Coleta prioritária (${priorityBins.length})`],
                ["atingido", `Limite atingido (${reachedBins.length})`],
                ["proximo", `Próximas do limite (${approachingBins.length})`],
                [
                  "sem_leitura",
                  `Aguardando sensor (${binSnapshots.filter((b) => b.level === "sem_leitura").length})`,
                ],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={filter === key ? "default" : "outline"}
                className="h-7 px-2.5 text-xs"
                onClick={() => setFilter(key)}
              >
                {label}
              </Button>
            ))}
          </div>

          {!visibleBins.length ? (
            <Empty>Nenhuma lixeira encontrada para este filtro.</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Estação</TableHead>
                  <TableHead>Lixeira / Compartimento</TableHead>
                  <TableHead className="w-40">Ocupação</TableHead>
                  <TableHead>Status de coleta</TableHead>
                  <TableHead>Última leitura</TableHead>
                  <TableHead className="text-right">Ação</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleBins.map((b) => {
                  const pct = b.fillPercent ?? 0;
                  const barColor =
                    b.level === "prioritaria"
                      ? "bg-destructive"
                      : b.level === "atingido"
                        ? "bg-warning"
                        : b.level === "proximo"
                          ? "bg-tech"
                          : "bg-primary";
                  return (
                    <TableRow key={b.key}>
                      <TableCell className="font-semibold text-forest">{b.stationName}</TableCell>
                      <TableCell>{DESTINATION_LABEL[b.compartment]}</TableCell>
                      <TableCell>
                        {b.fillPercent != null ? (
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full rounded-full transition-all ${barColor}`}
                                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                              />
                            </div>
                            <span className="w-10 text-right text-xs font-bold tabular-nums">
                              {num(pct)}%
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">Sem leitura</span>
                        )}
                      </TableCell>
                      <TableCell>
                        {b.level === "prioritaria" ? (
                          <Badge variant="destructive">Coleta prioritária</Badge>
                        ) : b.level === "atingido" ? (
                          <Badge variant="warning">Solicitar caminhão</Badge>
                        ) : b.level === "proximo" ? (
                          <Badge variant="secondary">{OCCUPANCY_LABEL[b.level]}</Badge>
                        ) : b.level === "normal" ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                            <CheckCircle2 className="size-3.5" /> Normal
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            Aguardando sensor físico
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {b.recordedAt ? (
                          <span className="inline-flex items-center gap-1.5">
                            {dateTime(b.recordedAt)}
                            {b.simulated && (
                              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                                Simulado
                              </Badge>
                            )}
                          </span>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        {requests[b.key]?.status === "solicitada" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <Badge variant="secondary">Coleta solicitada</Badge>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-xs"
                              onClick={() => completeCollection(b.key, b.stationName, b.compartment)}
                            >
                              Concluir
                            </Button>
                          </div>
                        ) : b.level === "prioritaria" ||
                          b.level === "atingido" ||
                          b.level === "proximo" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={b.level === "prioritaria" ? "destructive" : "outline"}
                            className="h-7 px-2.5 text-xs"
                            onClick={() => requestCollection(b)}
                          >
                            <Truck className="size-3.5" /> Solicitar coleta
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Panel>
      </div>

      <Panel title="Histórico recente de leituras dos sensores" icon={Activity} tone="green">
        {!history.data?.length ? (
          <Empty>Nenhuma leitura recebida dos sensores físicos até o momento.</Empty>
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

function Destinations({
  rows,
  totalWeight,
  totalRevenue,
  hasWeight,
  hasRevenue,
  saving,
  onChangeField,
  onEstimate,
  onReset,
  onSave,
}: {
  rows: CategoryFinanceRow[];
  totalWeight: number;
  totalRevenue: number;
  hasWeight: boolean;
  hasRevenue: boolean;
  saving: boolean;
  onChangeField: (category: string, field: "weight" | "price", value: string) => void;
  onEstimate: () => void;
  onReset: () => void;
  onSave: () => void;
}) {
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
        title="Receita e peso por categoria"
        icon={CircleDollarSign}
        tone="green"
        className="lg:col-span-2"
        action={
          <div className="flex flex-wrap gap-1.5">
            <Button type="button" size="sm" variant="outline" onClick={onEstimate}>
              <Sparkles /> Estimar pelos descartes
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={onReset}>
              <RotateCcw /> Restaurar
            </Button>
            <Button type="button" size="sm" disabled={saving} onClick={onSave}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />} Salvar
            </Button>
          </div>
        }
      >
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Categoria</TableHead>
              <TableHead className="w-32 text-right">Peso (kg)</TableHead>
              <TableHead className="w-32 text-right">Preço/kg (R$)</TableHead>
              <TableHead className="text-right">Valor arrecadado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const v = revenue(r.weight_kg, r.price_per_kg);
              return (
                <TableRow key={r.category}>
                  <TableCell>
                    <div className="font-semibold text-forest">{categoryLabel(r.category)}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {num(r.discard_count)} descarte(s)
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0,00"
                      aria-label={`Peso em kg para ${categoryLabel(r.category)}`}
                      className="ml-auto h-8 w-28 text-right tabular-nums"
                      value={r.weightInput}
                      onChange={(e) => onChangeField(r.category, "weight", e.target.value)}
                    />
                  </TableCell>
                  <TableCell className="text-right">
                    <Input
                      type="number"
                      min={0}
                      step="0.01"
                      inputMode="decimal"
                      placeholder="0,00"
                      aria-label={`Preço por kg para ${categoryLabel(r.category)}`}
                      className="ml-auto h-8 w-28 text-right tabular-nums"
                      value={r.priceInput}
                      onChange={(e) => onChangeField(r.category, "price", e.target.value)}
                    />
                  </TableCell>
                  <TableCell className="text-right font-bold tabular-nums">
                    {v != null ? brl(v) : "—"}
                  </TableCell>
                </TableRow>
              );
            })}
            <TableRow className="bg-muted/40 font-bold">
              <TableCell className="text-forest">Total</TableCell>
              <TableCell className="text-right tabular-nums">
                {hasWeight ? `${num(totalWeight, 2)} kg` : "—"}
              </TableCell>
              <TableCell className="text-right text-xs font-normal text-muted-foreground">
                —
              </TableCell>
              <TableCell className="text-right text-forest tabular-nums">
                {hasRevenue ? brl(totalRevenue) : "—"}
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <p className="mt-2 text-[11px] text-muted-foreground">
          Defina o peso (kg) e o valor por kg de cada categoria para acompanhar o peso total e o
          valor arrecadado em tempo real.
        </p>
      </Panel>
    </div>
  );
}


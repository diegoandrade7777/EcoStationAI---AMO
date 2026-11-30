/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed rows from joined views and external payloads */
import { Fragment, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Banknote,
  Scale,
  Gauge,
  Award,
  Download,
  Plus,
  AlertTriangle,
  ShieldCheck,
  Building2,
  Activity,
  Route as RouteIcon,
  UsersRound,
  ScrollText,
  SlidersHorizontal,
  KeyRound,
  RadioTower,
  CircleDollarSign,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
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
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Kpi, Panel, Empty } from "@/components/ecostation/kpi";
import { PageHeader } from "@/components/ecostation/page-header";
import { DiscardTable, useStats } from "@/components/ecostation/data";
import { listAccounts } from "@/lib/admin.functions";
import {
  CATEGORY_LABEL,
  categoryLabel,
  DESTINATIONS,
  DESTINATION_LABEL,
  DEFAULT_ALERT_THRESHOLD,
  brl,
  dateTime,
  isAlert,
  isCategory,
  isStationOnline,
  num,
  pageHead,
  revenue,
  toCsv,
  type Destination,
} from "@/lib/ecostation";

export const Route = createFileRoute("/_authenticated/gestores")({
  head: () =>
    pageHead(
      "Área dos gestores",
      "Estações, telemetria, cidadãos, regras de pontuação e permissões.",
    ),
  component: Gestores,
});

function Gestores() {
  const { isAdmin } = Route.useRouteContext();
  const stats = useStats();
  const citizens = useQuery({
    queryKey: ["citizens"],
    queryFn: async () =>
      (await supabase.from("citizen_balances").select("*").order("name").limit(500)).data ?? [],
  });
  const s = stats.data ?? [];
  const weights = s.filter((r) => r.weight_kg != null);
  const revs = s
    .map((r) => revenue(r.weight_kg, r.price_per_kg))
    .filter((v): v is number => v != null);
  const c = citizens.data ?? [];
  const active = c.filter((x) => (x.discard_count ?? 0) > 0).length;

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Administração e controle"
        title="Área dos Gestores"
        description="Estações, sensores, cidadãos, regras e permissões em um único centro de controle."
        icon={ShieldCheck}
        tone="gestores"
        action={
          <Badge variant={isAdmin ? "lime" : "tech"} className="gap-1.5 px-3 py-1.5">
            {isAdmin ? <ShieldCheck className="size-3.5" /> : <UsersRound className="size-3.5" />}
            {isAdmin ? "Acesso de administrador" : "Acesso de operador"}
          </Badge>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
      <Tabs defaultValue="estacoes" className="space-y-2">
        <TabsList className="flex h-auto max-w-full flex-wrap justify-start gap-1 rounded-xl border bg-card p-1.5 shadow-xs">
          <TabsTrigger value="estacoes">
            <Building2 /> Estações
          </TabsTrigger>
          <TabsTrigger value="telemetria">
            <RadioTower /> Telemetria
          </TabsTrigger>
          <TabsTrigger value="destino">
            <CircleDollarSign /> Destino e receita
          </TabsTrigger>
          <TabsTrigger value="cidadaos">
            <UsersRound /> Cidadãos
          </TabsTrigger>
          <TabsTrigger value="descartes">
            <ScrollText /> Descartes
          </TabsTrigger>
          {isAdmin && (
            <TabsTrigger value="regras">
              <SlidersHorizontal /> Regras
            </TabsTrigger>
          )}
          {isAdmin && (
            <TabsTrigger value="permissoes">
              <KeyRound /> Permissões
            </TabsTrigger>
          )}
        </TabsList>
        <TabsContent value="estacoes" className="mt-3">
          <Stations isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="telemetria" className="mt-3">
          <Telemetry isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="destino" className="mt-3">
          <Destinations rows={s} />
        </TabsContent>
        <TabsContent value="cidadaos" className="mt-3">
          <Citizens rows={c} isAdmin={isAdmin} />
        </TabsContent>
        <TabsContent value="descartes" className="mt-3">
          <Discards />
        </TabsContent>
        {isAdmin && (
          <TabsContent value="regras" className="mt-3">
            <Rules />
          </TabsContent>
        )}
        {isAdmin && (
          <TabsContent value="permissoes" className="mt-3">
            <Permissions />
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}

function useSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: async () =>
      (await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle()).data,
  });
}
function useLatest() {
  return useQuery({
    queryKey: ["latest-telemetry"],
    refetchInterval: 30000,
    queryFn: async () => (await supabase.from("latest_telemetry").select("*")).data ?? [],
  });
}

function Stations({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [loc, setLoc] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const stations = useQuery({
    queryKey: ["stations"],
    queryFn: async () => (await supabase.from("stations").select("*").order("name")).data ?? [],
  });
  const latest = useLatest();
  const threshold = useSettings().data?.alert_threshold ?? DEFAULT_ALERT_THRESHOLD;
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("stations").insert({ name, location: loc });
    if (error) return void toast.error(error.message);
    setName("");
    setLoc("");
    qc.invalidateQueries({ queryKey: ["stations"] });
    qc.invalidateQueries({ queryKey: ["stations-min"] });
  }
  async function setStatus(id: string, status: string) {
    const { error } = await supabase.from("stations").update({ status }).eq("id", id);
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["stations"] });
  }
  return (
    <Panel
      title="Ocupação das estações"
      icon={Building2}
      tone="green"
      action={
        isAdmin ? (
          <form onSubmit={add} className="flex flex-wrap gap-2">
            <Input
              className="h-8 w-36"
              placeholder="Nome"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <Input
              className="h-8 w-40"
              placeholder="Localização"
              value={loc}
              onChange={(e) => setLoc(e.target.value)}
            />
            <Button size="sm" type="submit">
              <Plus /> Estação
            </Button>
          </form>
        ) : undefined
      }
    >
      {!stations.data?.length ? (
        <Empty>Nenhuma estação cadastrada.</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Localização</TableHead>
              <TableHead>Ocupação máx.</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Última atualização</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {stations.data.map((st) => {
              const reads = (latest.data ?? []).filter((r) => r.station_id === st.id);
              const max = reads.length ? Math.max(...reads.map((r) => r.fill_percent ?? 0)) : null;
              return (
                <Fragment key={st.id}>
                  <TableRow>
                    <TableCell className="font-semibold">{st.name}</TableCell>
                    <TableCell>{st.location || "—"}</TableCell>
                    <TableCell className="w-44">
                      {max == null ? (
                        <span className="text-muted-foreground">Sem leituras</span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Progress
                            value={max}
                            className="h-2"
                            indicatorClassName={isAlert(max, threshold) ? "bg-warning" : ""}
                          />
                          <span
                            className={`text-xs font-bold tabular-nums ${isAlert(max, threshold) ? "text-warning-foreground" : "text-primary"}`}
                          >
                            {num(max)}%
                          </span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {isAdmin ? (
                        <Select value={st.status} onValueChange={(v) => setStatus(st.id, v)}>
                          <SelectTrigger className="h-8 w-32">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="ativa">Ativa</SelectItem>
                            <SelectItem value="inativa">Inativa</SelectItem>
                            <SelectItem value="manutencao">Manutenção</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="outline">{st.status}</Badge>
                      )}
                      <span className="ml-2 text-[11px] text-muted-foreground">
                        {isStationOnline(st.last_seen_at) ? "online" : "sem sinal"}
                      </span>
                    </TableCell>
                    <TableCell>{st.last_seen_at ? dateTime(st.last_seen_at) : "—"}</TableCell>
                    <TableCell>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setOpen(open === st.id ? null : st.id)}
                      >
                        Detalhes
                      </Button>
                    </TableCell>
                  </TableRow>
                  {open === st.id && (
                    <TableRow key={st.id + "-d"}>
                      <TableCell colSpan={6} className="bg-muted">
                        <div className="text-xs">
                          <div className="mb-1 font-semibold">
                            ID para os sensores: <code>{st.id}</code>
                          </div>
                          {reads.length
                            ? reads.map((r) => (
                                <div key={r.id}>
                                  {DESTINATION_LABEL[r.compartment as Destination]}:{" "}
                                  {num(r.fill_percent ?? 0)}% · {dateTime(r.recorded_at!)}
                                </div>
                              ))
                            : "Nenhuma leitura de sensor recebida."}
                        </div>
                      </TableCell>
                    </TableRow>
                  )}
                </Fragment>
              );
            })}
          </TableBody>
        </Table>
      )}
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
      <Panel
        title="Histórico de telemetria"
        icon={Activity}
        tone="tech"
        className="lg:col-span-2"
      >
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

function Destinations({ rows }: { rows: any[] }) {
  const sum = (k: string) => rows.reduce((a, r) => a + (r[k] ?? 0), 0);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Panel title="Destino dos resíduos" icon={RouteIcon} tone="tech">
        {[
          ["seco_count", "seco"],
          ["lava_seca_count", "lava_seca"],
          ["bloqueado_count", "bloqueado"],
        ].map(([k, d]) => (
          <div key={k} className="flex justify-between border-b py-2 text-sm last:border-0">
            <span>{DESTINATION_LABEL[d as Destination]}</span>
            <span className="font-bold">{num(sum(k!))}</span>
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

function download(name: string, csv: string) {
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function Citizens({ rows, isAdmin }: { rows: any[]; isAdmin: boolean }) {
  const qc = useQueryClient();
  const [ra, setRa] = useState("");
  const [name, setName] = useState("");
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("citizens").insert({ ra: ra.trim(), name: name.trim() });
    if (error) return void toast.error(error.message);
    setRa("");
    setName("");
    qc.invalidateQueries({ queryKey: ["citizens"] });
  }
  async function toggle(id: string, status: string) {
    const { error } = await supabase
      .from("citizens")
      .update({ status: status === "ativo" ? "bloqueado" : "ativo" })
      .eq("id", id);
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["citizens"] });
  }
  return (
    <Panel
      title="Cidadãos cadastrados"
      icon={UsersRound}
      tone="lime"
      action={
        <form onSubmit={add} className="flex gap-2">
          <Input
            className="h-8 w-28"
            placeholder="ID/RA"
            value={ra}
            onChange={(e) => setRa(e.target.value)}
            required
          />
          <Input
            className="h-8 w-40"
            placeholder="Nome"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
          <Button size="sm" type="submit">
            <Plus /> Cadastrar
          </Button>
        </form>
      }
    >
      {!rows.length ? (
        <Empty>Nenhum cidadão cadastrado.</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID/RA</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead className="text-right">Descartes</TableHead>
              <TableHead className="text-right">EcoPoints</TableHead>
              <TableHead>Situação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-mono text-xs">{c.ra}</TableCell>
                <TableCell>{c.name}</TableCell>
                <TableCell className="text-right">{c.discard_count}</TableCell>
                <TableCell className="text-right font-bold">{c.points}</TableCell>
                <TableCell>
                  {isAdmin ? (
                    <Button
                      size="sm"
                      variant={c.status === "ativo" ? "outline" : "destructive"}
                      onClick={() => toggle(c.id, c.status)}
                    >
                      {c.status}
                    </Button>
                  ) : (
                    <Badge variant="outline">{c.status}</Badge>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Panel>
  );
}

function Discards() {
  const q = useQuery({
    queryKey: ["discards", "all"],
    queryFn: async () =>
      (
        await supabase
          .from("discards")
          .select("*, citizens(name, ra)")
          .order("created_at", { ascending: false })
          .limit(1000)
      ).data ?? [],
  });
  function exportCsv() {
    download(
      `descartes-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(
        (q.data ?? []).map((d: any) => ({
          data: d.created_at,
          ra: d.citizens?.ra ?? "",
          usuario: d.citizens?.name ?? "",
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
  }
  return (
    <Panel
      title="Consulta de descartes"
      icon={ScrollText}
      tone="default"
      action={
        <Button size="sm" variant="outline" disabled={!q.data?.length} onClick={exportCsv}>
          <Download /> Exportar CSV
        </Button>
      }
    >
      {!q.data?.length ? (
        <Empty>Nenhum descarte registrado.</Empty>
      ) : (
        <DiscardTable rows={q.data} />
      )}
    </Panel>
  );
}

function Rules() {
  const qc = useQueryClient();
  const rules = useQuery({
    queryKey: ["rules"],
    queryFn: async () =>
      (await supabase.from("material_rules").select("*").order("category")).data ?? [],
  });
  async function save(category: string, patch: Record<string, unknown>) {
    const { error } = await supabase
      .from("material_rules")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("category", category);
    if (error) toast.error(error.message);
    else {
      toast.success("Regra salva.");
      qc.invalidateQueries();
    }
  }
  return (
    <Panel title="Regras de pontuação e destino" icon={SlidersHorizontal} tone="green">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Categoria</TableHead>
            <TableHead>Destino</TableHead>
            <TableHead>Pontos</TableHead>
            <TableHead>Preço por kg (R$)</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rules.data?.map((r) => (
            <TableRow key={r.category}>
              <TableCell className="font-semibold">{categoryLabel(r.category)}</TableCell>
              <TableCell>
                <Select
                  value={r.destination ?? ""}
                  onValueChange={(v) => save(r.category, { destination: v })}
                >
                  <SelectTrigger className="h-8 w-48">
                    <SelectValue placeholder="Não configurado" />
                  </SelectTrigger>
                  <SelectContent>
                    {DESTINATIONS.map((d) => (
                      <SelectItem key={d} value={d}>
                        {DESTINATION_LABEL[d]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  min={0}
                  className="h-8 w-24"
                  defaultValue={r.points ?? ""}
                  placeholder="—"
                  onBlur={(e) =>
                    e.target.value !== String(r.points ?? "") &&
                    save(r.category, {
                      points: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </TableCell>
              <TableCell>
                <Input
                  type="number"
                  min={0}
                  step="0.01"
                  className="h-8 w-28"
                  defaultValue={r.price_per_kg ?? ""}
                  placeholder="—"
                  onBlur={(e) =>
                    e.target.value !== String(r.price_per_kg ?? "") &&
                    save(r.category, {
                      price_per_kg: e.target.value === "" ? null : Number(e.target.value),
                    })
                  }
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-2 text-[11px] text-muted-foreground">
        Categorias sem destino e pontos configurados não podem ser registradas no Totem.
      </p>
    </Panel>
  );
}

function Permissions() {
  const qc = useQueryClient();
  const fn = useServerFn(listAccounts);
  const q = useQuery({ queryKey: ["accounts"], queryFn: () => fn() });
  async function grant(userId: string, role: "admin" | "operador") {
    const { error } = await supabase.from("user_roles").insert({ user_id: userId, role });
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["accounts"] });
  }
  async function revoke(userId: string, role: "admin" | "operador") {
    const { error } = await supabase
      .from("user_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", role);
    if (error) toast.error(error.message);
    else qc.invalidateQueries({ queryKey: ["accounts"] });
  }
  return (
    <Panel title="Contas da equipe e permissões" icon={KeyRound} tone="lime">
      {q.isError ? (
        <Empty>Não foi possível carregar as contas.</Empty>
      ) : !q.data?.length ? (
        <Empty>Carregando…</Empty>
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
                <TableCell>{dateTime(u.createdAt)}</TableCell>
                <TableCell className="space-x-1">
                  {u.roles.length ? (
                    u.roles.map((r) => <Badge key={r}>{r}</Badge>)
                  ) : (
                    <span className="text-xs text-muted-foreground">sem acesso</span>
                  )}
                </TableCell>
                <TableCell className="space-x-1 text-right">
                  {(["operador", "admin"] as const).map((r) =>
                    u.roles.includes(r) ? (
                      <Button key={r} size="sm" variant="ghost" onClick={() => revoke(u.id, r)}>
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
    </Panel>
  );
}

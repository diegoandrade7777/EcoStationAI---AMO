import { useMemo, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Award,
  BarChart3,
  Building2,
  CalendarRange,
  ChartPie,
  CircleDollarSign,
  FileDown,
  FileText,
  GitCompareArrows,
  History,
  Leaf,
  Loader2,
  Package,
  Power,
  PowerOff,
  Recycle,
  ScrollText,
  TrendingUp,
  Trophy,
  UsersRound,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Kpi, Panel, Empty } from "@/components/ecostation/kpi";
import { PageHeader } from "@/components/ecostation/page-header";
import { DiscardTable } from "@/components/ecostation/data";
import { downloadFile, useStations } from "@/components/ecostation/queries";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  dashboardOptions,
  reportCsv,
  reportDiscards,
  reportPdf,
  weightLabel,
  type Totals,
} from "@/lib/analytics";
import {
  CATEGORIES,
  PERIODS,
  PERIOD_LABEL,
  STATION_STATUS_LABEL,
  brl,
  categoryLabel,
  dateOnly,
  maskRa,
  num,
  pageHead,
  periodRange,
  revenue,
  type Period,
} from "@/lib/ecostation";

type GestaoSearch = { period?: Period; from?: string; to?: string; station?: string };
type LooseSearch = { [K in keyof GestaoSearch]?: GestaoSearch[K] | undefined };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f-]{36}$/i;

function clean(s: LooseSearch): GestaoSearch {
  const o: GestaoSearch = {};
  if (s.period && s.period !== "30d") o.period = s.period;
  if (s.period === "custom") {
    if (s.from) o.from = s.from;
    if (s.to) o.to = s.to;
  }
  if (s.station) o.station = s.station;
  return o;
}

export const Route = createFileRoute("/_authenticated/gestao")({
  beforeLoad: ({ context }) => {
    if (!context.isAdmin) throw redirect({ to: "/totem" });
  },
  head: () =>
    pageHead(
      "Gestão e ESG",
      "Painel ambiental e operacional com filtros, gráficos e relatórios dos descartes registrados.",
    ),
  validateSearch: (s: Record<string, unknown>): GestaoSearch => {
    const period = (PERIODS as readonly unknown[]).includes(s["period"])
      ? (s["period"] as Period)
      : undefined;
    const str = (v: unknown, re: RegExp) => (typeof v === "string" && re.test(v) ? v : undefined);
    return clean({
      period,
      from: str(s["from"], DATE),
      to: str(s["to"], DATE),
      station: str(s["station"], UUID),
    });
  },
  component: Gestao,
});

const CAT_COLOR: Record<string, string> = {
  plastico: "var(--chart-1)",
  metal: "var(--chart-3)",
  vidro: "var(--chart-5)",
  papel: "var(--chart-4)",
  organico: "var(--chart-2)",
  reciclavel_sujo: "var(--chart-6)",
  outros: "var(--muted-foreground)",
};
const chartConfig = {
  collected: { label: "Materiais", color: "var(--chart-1)" },
  operations: { label: "Operações", color: "var(--chart-1)" },
  points: { label: "EcoPoints", color: "var(--chart-3)" },
} satisfies ChartConfig;

const dayLabel = (p: string) => `${p.slice(8, 10)}/${p.slice(5, 7)}`;
const monthLabel = (p: string) => `${p.slice(5, 7)}/${p.slice(0, 4)}`;

function variation(cur: number, prev: number): string {
  if (prev === 0) return cur === 0 ? "Sem variação" : "Sem base anterior";
  const pct = ((cur - prev) / prev) * 100;
  return `${pct > 0 ? "+" : ""}${num(pct, 1)}%`;
}

function Gestao() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const period = search.period ?? "30d";
  const stations = useStations();
  const [exporting, setExporting] = useState<"pdf" | "csv" | null>(null);
  const update = (patch: LooseSearch) =>
    void navigate({ search: (prev) => clean({ ...prev, ...patch }), replace: true });

  const invalidRange =
    period === "custom" && !!search.from && !!search.to && search.from > search.to;
  const filter = useMemo(() => {
    const r = periodRange(period, new Date(), search.from, search.to);
    return {
      start: r.start.toISOString(),
      end: r.end.toISOString(),
      station: search.station ?? "",
    };
  }, [period, search.from, search.to, search.station]);
  const q = useQuery({ ...dashboardOptions(filter), enabled: !invalidRange });
  const d = q.data;

  const periodText = `${dateOnly(filter.start)} a ${dateOnly(new Date(new Date(filter.end).getTime() - 1).toISOString())}`;
  const stationText = search.station
    ? (stations.data?.find((s) => s.id === search.station)?.name ?? "Estação selecionada")
    : "Todas as estações";

  async function exportReport(kind: "pdf" | "csv") {
    if (!d) return;
    setExporting(kind);
    try {
      const rows = await reportDiscards(filter);
      if (kind === "csv")
        downloadFile(
          `ecostation-esg-${new Date().toISOString().slice(0, 10)}.csv`,
          reportCsv(d, rows, periodText, stationText),
        );
      else await reportPdf(d, rows, periodText, stationText);
      toast.success(
        `Relatório ${kind.toUpperCase()} gerado com ${num(rows.length)} operação(ões).`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar o relatório.");
    } finally {
      setExporting(null);
    }
  }

  const cat = (c: string) => d?.categories.find((x) => x.category === c)?.collected ?? 0;
  const catData = (d?.categories ?? [])
    .map((c) => ({ key: c.category, name: categoryLabel(c.category), collected: c.collected }))
    .filter((c) => c.collected > 0);
  const days = (d?.days ?? []).map((x) => ({ ...x, label: dayLabel(x.period) }));
  const months = (d?.months ?? []).map((x) => ({ ...x, label: monthLabel(x.period) }));
  const stationData = (d?.stations ?? []).filter((s) => s.operations > 0);
  const empty = !!d && d.totals.operations === 0;
  const emptyMsg = "Nenhuma operação registrada neste período.";
  const compare: [string, keyof Totals][] = [
    ["Operações realizadas", "operations"],
    ["Materiais reciclados", "recycled"],
    ["EcoPoints distribuídos", "points"],
    ["Cidadãos participantes", "participants"],
    ["Orgânicos", "blocked"],
  ];

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Inteligência e sustentabilidade"
        title="Gestão e ESG"
        description="Indicadores calculados exclusivamente a partir dos descartes registrados."
        icon={BarChart3}
        tone="gestao"
        action={
          <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
            <Leaf className="size-3.5" /> Dados operacionais reais
          </Badge>
        }
      />

      <section className="panel grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[220px_220px_minmax(0,1fr)_auto] lg:items-end">
        <div className="grid gap-1.5">
          <Label htmlFor="f-period">Período</Label>
          <Select value={period} onValueChange={(v) => update({ period: v as Period })}>
            <SelectTrigger id="f-period">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p} value={p}>
                  {PERIOD_LABEL[p]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="f-station">Estação</Label>
          <Select
            value={search.station ?? "todas"}
            onValueChange={(v) => update({ station: v === "todas" ? undefined : v })}
          >
            <SelectTrigger id="f-station">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas as estações</SelectItem>
              {stations.data?.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {period === "custom" ? (
          <div className="grid grid-cols-2 gap-2">
            <div className="grid gap-1.5">
              <Label htmlFor="f-from">De</Label>
              <Input
                id="f-from"
                type="date"
                value={search.from ?? ""}
                onChange={(e) => update({ from: e.target.value || undefined })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="f-to">Até</Label>
              <Input
                id="f-to"
                type="date"
                value={search.to ?? ""}
                onChange={(e) => update({ to: e.target.value || undefined })}
              />
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground lg:pb-2.5">
            <CalendarRange className="size-4 shrink-0" /> {periodText} · {stationText}
          </div>
        )}
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={!d || !!exporting}
            onClick={() => exportReport("pdf")}
          >
            {exporting === "pdf" ? <Loader2 className="animate-spin" /> : <FileText />} PDF
          </Button>
          <Button
            variant="outline"
            disabled={!d || !!exporting}
            onClick={() => exportReport("csv")}
          >
            {exporting === "csv" ? <Loader2 className="animate-spin" /> : <FileDown />} CSV
          </Button>
        </div>
      </section>

      {invalidRange ? (
        <Empty>A data inicial deve ser anterior ou igual à data final.</Empty>
      ) : q.isLoading ? (
        <Empty>
          <Loader2 className="mx-auto size-5 animate-spin" />
        </Empty>
      ) : q.isError || !d ? (
        <Empty>
          Não foi possível carregar os indicadores.{" "}
          <button
            type="button"
            className="font-bold text-primary underline"
            onClick={() => q.refetch()}
          >
            Tentar novamente
          </button>
        </Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            <Kpi
              icon={Recycle}
              label="Materiais reciclados"
              value={num(d.totals.recycled)}
              hint={weightLabel(d.totals.weight_kg, d.totals.recycled)}
              tone="green"
            />
            {CATEGORIES.map((c) => (
              <Kpi
                key={c}
                icon={Package}
                label={categoryLabel(c)}
                value={num(cat(c))}
                tone={c === "outros" ? "orange" : "lime"}
              />
            ))}
            <Kpi
              icon={Award}
              label="EcoPoints distribuídos"
              value={num(d.totals.points)}
              tone="tech"
            />
            <Kpi
              icon={ScrollText}
              label="Operações realizadas"
              value={num(d.totals.operations)}
              hint={`${num(d.totals.blocked)} bloqueada(s)`}
              tone="green"
            />
            <Kpi
              icon={UsersRound}
              label="Cidadãos cadastrados"
              value={num(d.citizens_registered)}
              hint={`${num(d.totals.participants)} participaram no período`}
              tone="tech"
            />
            <Kpi
              icon={Building2}
              label="Estações cadastradas"
              value={num(d.stations_registered)}
              hint={
                d.stations_maintenance ? `${num(d.stations_maintenance)} em manutenção` : undefined
              }
              tone="green"
            />
            <Kpi icon={Power} label="Estações ativas" value={num(d.stations_active)} tone="lime" />
            <Kpi
              icon={PowerOff}
              label="Estações inativas"
              value={num(d.stations_inactive)}
              tone="orange"
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Panel title="Reciclagem por tipo de material" icon={BarChart3} tone="green">
              {!catData.length ? (
                <Empty>{emptyMsg}</Empty>
              ) : (
                <ChartContainer config={chartConfig} className="h-64 w-full">
                  <BarChart data={catData} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tickMargin={10} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                    <ChartTooltip
                      cursor={{ fill: "var(--muted)" }}
                      content={<ChartTooltipContent />}
                    />
                    <Bar dataKey="collected" radius={[7, 7, 2, 2]} maxBarSize={52}>
                      {catData.map((e) => (
                        <Cell key={e.key} fill={CAT_COLOR[e.key] ?? "var(--chart-1)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ChartContainer>
              )}
            </Panel>
            <Panel title="Distribuição dos materiais coletados" icon={ChartPie} tone="tech">
              {!catData.length ? (
                <Empty>{emptyMsg}</Empty>
              ) : (
                <div className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
                  <ChartContainer config={chartConfig} className="mx-auto h-56 w-full">
                    <PieChart>
                      <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
                      <Pie
                        data={catData}
                        dataKey="collected"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={3}
                        strokeWidth={0}
                      >
                        {catData.map((e) => (
                          <Cell key={e.key} fill={CAT_COLOR[e.key] ?? "var(--chart-1)"} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ChartContainer>
                  <div className="grid gap-1.5">
                    {catData.map((e) => (
                      <div key={e.key} className="flex items-center justify-between gap-3 text-xs">
                        <span className="flex items-center gap-2 text-muted-foreground">
                          <span
                            className="size-2 rounded-full"
                            style={{ backgroundColor: CAT_COLOR[e.key] }}
                          />
                          {e.name}
                        </span>
                        <span className="font-extrabold text-forest tabular-nums">
                          {num((e.collected / d.totals.recycled) * 100, 1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Panel>
            <Panel title="Volume de resíduos por período" icon={CalendarRange} tone="green">
              {!days.length ? (
                <Empty>{emptyMsg}</Empty>
              ) : (
                <ChartContainer config={chartConfig} className="h-64 w-full">
                  <BarChart data={days} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={10}
                      minTickGap={18}
                    />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                    <ChartTooltip
                      cursor={{ fill: "var(--muted)" }}
                      content={<ChartTooltipContent />}
                    />
                    <Bar
                      dataKey="operations"
                      fill="var(--color-operations)"
                      radius={[5, 5, 1, 1]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ChartContainer>
              )}
            </Panel>
            <Panel title="EcoPoints distribuídos por período" icon={Award} tone="tech">
              {!days.length ? (
                <Empty>{emptyMsg}</Empty>
              ) : (
                <ChartContainer config={chartConfig} className="h-64 w-full">
                  <AreaChart data={days} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tickMargin={10}
                      minTickGap={18}
                    />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Area
                      dataKey="points"
                      type="monotone"
                      stroke="var(--color-points)"
                      fill="var(--color-points)"
                      fillOpacity={0.18}
                      strokeWidth={2}
                      dot={days.length < 3}
                    />
                  </AreaChart>
                </ChartContainer>
              )}
            </Panel>
            <Panel title="Evolução da reciclagem ao longo dos meses" icon={TrendingUp} tone="green">
              {!months.length ? (
                <Empty>{emptyMsg}</Empty>
              ) : (
                <ChartContainer config={chartConfig} className="h-64 w-full">
                  <LineChart data={months} margin={{ top: 12, right: 12, left: -18, bottom: 0 }}>
                    <CartesianGrid vertical={false} strokeDasharray="4 4" />
                    <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={10} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                    <ChartTooltip content={<ChartTooltipContent />} />
                    <Line
                      dataKey="collected"
                      type="monotone"
                      stroke="var(--color-collected)"
                      strokeWidth={2.5}
                      dot
                    />
                  </LineChart>
                </ChartContainer>
              )}
            </Panel>
            <Panel title="Desempenho individual das estações" icon={Building2} tone="lime">
              {!stationData.length ? (
                <Empty>{d.stations.length ? emptyMsg : "Nenhuma estação cadastrada."}</Empty>
              ) : (
                <ChartContainer config={chartConfig} className="h-64 w-full">
                  <BarChart
                    data={stationData}
                    layout="vertical"
                    margin={{ top: 4, right: 12, left: 8, bottom: 0 }}
                  >
                    <CartesianGrid horizontal={false} strokeDasharray="4 4" />
                    <XAxis type="number" allowDecimals={false} axisLine={false} tickLine={false} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      axisLine={false}
                      tickLine={false}
                    />
                    <ChartTooltip
                      cursor={{ fill: "var(--muted)" }}
                      content={<ChartTooltipContent />}
                    />
                    <Bar
                      dataKey="operations"
                      fill="var(--color-operations)"
                      radius={[1, 6, 6, 1]}
                      maxBarSize={26}
                    />
                  </BarChart>
                </ChartContainer>
              )}
            </Panel>
          </div>

          <h2 className="pt-2 text-base font-extrabold text-forest">Relatórios ESG</h2>
          <div className="grid items-start gap-4 xl:grid-cols-2">
            <Panel
              title="Comparação com o período anterior"
              icon={GitCompareArrows}
              tone="green"
              contentClassName="p-0 sm:p-4"
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Indicador</TableHead>
                    <TableHead className="text-right">Selecionado</TableHead>
                    <TableHead className="text-right">Anterior</TableHead>
                    <TableHead className="text-right">Variação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {compare.map(([label, k]) => (
                    <TableRow key={k}>
                      <TableCell className="font-semibold">{label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {num(d.totals[k] ?? 0)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {num(d.previous[k] ?? 0)}
                      </TableCell>
                      <TableCell className="text-right font-bold tabular-nums">
                        {variation(d.totals[k] ?? 0, d.previous[k] ?? 0)}
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="font-semibold">Peso medido</TableCell>
                    <TableCell className="text-right">
                      {weightLabel(d.totals.weight_kg, d.totals.recycled)}
                    </TableCell>
                    <TableCell className="text-right">
                      {weightLabel(d.previous.weight_kg, d.previous.recycled)}
                    </TableCell>
                    <TableCell className="text-right font-bold">
                      {d.totals.weight_kg != null && d.previous.weight_kg != null
                        ? variation(d.totals.weight_kg, d.previous.weight_kg)
                        : "—"}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </Panel>
            <Panel
              title="Desempenho das estações"
              icon={Building2}
              tone="lime"
              contentClassName="p-0 sm:p-4"
            >
              {!d.stations.length ? (
                <Empty>Nenhuma estação cadastrada.</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Estação</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Operações</TableHead>
                      <TableHead className="text-right">EcoPoints</TableHead>
                      <TableHead className="text-right">Peso</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.stations.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell className="font-semibold text-forest">{s.name}</TableCell>
                        <TableCell>{STATION_STATUS_LABEL[s.status] ?? s.status}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {num(s.operations)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{num(s.points)}</TableCell>
                        <TableCell className="text-right">
                          {weightLabel(s.weight_kg, s.collected)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Panel>
            <Panel
              title="Indicadores por material"
              icon={CircleDollarSign}
              tone="green"
              contentClassName="p-0 sm:p-4"
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Material</TableHead>
                    <TableHead className="text-right">Reciclados</TableHead>
                    <TableHead className="text-right">EcoPoints</TableHead>
                    <TableHead className="text-right">Peso</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {d.categories.map((c) => {
                    const v = revenue(c.weight_kg, c.price_per_kg);
                    return (
                      <TableRow key={c.category}>
                        <TableCell className="font-semibold">{categoryLabel(c.category)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {num(c.collected)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{num(c.points)}</TableCell>
                        <TableCell className="text-right">
                          {weightLabel(c.weight_kg, c.collected)}
                        </TableCell>
                        <TableCell className="text-right">{v != null ? brl(v) : "—"}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              <p className="px-4 pt-2 pb-3 text-[11px] text-muted-foreground sm:px-0 sm:pb-0">
                Peso e valor só aparecem quando há pesagem registrada e preço configurado.
              </p>
            </Panel>
            <Panel
              title="Ranking de cidadãos no período"
              icon={Trophy}
              tone="lime"
              contentClassName="p-0 sm:p-4"
            >
              {!d.ranking.length ? (
                <Empty>{emptyMsg}</Empty>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>#</TableHead>
                      <TableHead>Nome</TableHead>
                      <TableHead className="text-right">Pontos</TableHead>
                      <TableHead className="text-right">Descartes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {d.ranking.map((c, i) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-extrabold">{i + 1}</TableCell>
                        <TableCell>
                          <div className="font-bold text-forest">{c.name}</div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {maskRa(c.ra)}
                          </div>
                        </TableCell>
                        <TableCell className="text-right font-bold tabular-nums">
                          {num(c.points)}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {num(c.operations)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Panel>
          </div>
          <Panel
            title="Histórico de materiais reciclados · 50 mais recentes do período"
            icon={History}
            contentClassName="p-0 sm:p-4"
          >
            {empty ? <Empty>{emptyMsg}</Empty> : <DiscardTable rows={d.recent} />}
          </Panel>
        </>
      )}
    </div>
  );
}

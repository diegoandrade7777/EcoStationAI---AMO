import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Scale,
  Droplets,
  Recycle,
  Award,
  BarChart3,
  Trophy,
  CircleDollarSign,
  History,
  Leaf,
  ChartPie,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "@/integrations/supabase/client";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Kpi, Panel, Empty } from "@/components/ecostation/kpi";
import { PageHeader } from "@/components/ecostation/page-header";
import { DiscardTable, useStats } from "@/components/ecostation/data";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  DESTINATION_LABEL,
  brl,
  categoryLabel,
  maskRa,
  num,
  pageHead,
  revenue,
  type Destination,
} from "@/lib/ecostation";

export const Route = createFileRoute("/_authenticated/gestao")({
  head: () =>
    pageHead(
      "Gestão e ESG",
      "Indicadores, ranking e histórico de descartes a partir dos registros reais.",
    ),
  component: Gestao,
});

const chartConfig = {
  descartes: { label: "Descartes", color: "var(--chart-1)" },
  seco: { label: DESTINATION_LABEL.seco, color: "var(--chart-1)" },
  lava_seca: { label: DESTINATION_LABEL.lava_seca, color: "var(--chart-3)" },
  bloqueado: { label: DESTINATION_LABEL.bloqueado, color: "var(--chart-4)" },
} satisfies ChartConfig;

function Gestao() {
  const stats = useStats();
  const ranking = useQuery({
    queryKey: ["ranking"],
    queryFn: async () =>
      (
        await supabase
          .from("citizen_balances")
          .select("*")
          .gt("discard_count", 0)
          .order("points", { ascending: false })
          .limit(10)
      ).data ?? [],
  });
  const history = useQuery({
    queryKey: ["discards", "recent"],
    queryFn: async () =>
      (
        await supabase
          .from("discards")
          .select("*, citizens(name)")
          .order("created_at", { ascending: false })
          .limit(50)
      ).data ?? [],
  });
  const s = stats.data ?? [];
  const totalWeight = s.reduce((a, r) => a + (r.weight_kg ?? 0), 0);
  const hasWeight = s.some((r) => r.weight_kg != null);
  const discards = s.reduce((a, r) => a + (r.discard_count ?? 0), 0);
  const points = s.reduce((a, r) => a + (r.points ?? 0), 0);
  const lava = s.reduce((a, r) => a + (r.lava_seca_count ?? 0), 0);
  const chartData = s
    .map((r) => ({ name: categoryLabel(r.category ?? ""), descartes: r.discard_count ?? 0 }))
    .filter((r) => r.descartes > 0);
  const destinationData = (["seco", "lava_seca", "bloqueado"] as const)
    .map((destination) => ({
      name: destination,
      value: s.reduce((a, r) => a + (r[`${destination}_count`] ?? 0), 0),
    }))
    .filter((r) => r.value > 0);

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Inteligência e sustentabilidade"
        title="Gestão e ESG"
        description="Indicadores e rastreabilidade calculados exclusivamente a partir dos descartes registrados."
        icon={BarChart3}
        tone="gestao"
        action={
          <Badge variant="secondary" className="gap-1.5 px-3 py-1.5">
            <Leaf className="size-3.5" /> Dados operacionais reais
          </Badge>
        }
      />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          icon={Scale}
          label="Material processado"
          value={hasWeight ? `${num(totalWeight, 1)} kg` : "—"}
          hint={hasWeight ? undefined : "Sem pesagem registrada"}
          tone="green"
        />
        <Kpi
          icon={Droplets}
          label="Encaminhados ao Lava & Seca"
          value={num(lava)}
          tone="tech"
        />
        <Kpi icon={Recycle} label="Descartes registrados" value={num(discards)} tone="lime" />
        <Kpi icon={Award} label="EcoPoints distribuídos" value={num(points)} tone="orange" />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,1fr)]">
        <Panel title="Descartes por material" icon={BarChart3} tone="green">
          {!chartData.length ? (
            <Empty>Os gráficos aparecem quando houver descartes registrados.</Empty>
          ) : (
            <ChartContainer config={chartConfig} className="h-64 w-full">
              <BarChart data={chartData} margin={{ top: 12, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid vertical={false} strokeDasharray="4 4" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tickMargin={10} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
                <ChartTooltip
                  cursor={{ fill: "var(--muted)" }}
                  content={<ChartTooltipContent />}
                />
                <Bar dataKey="descartes" radius={[7, 7, 2, 2]} maxBarSize={52}>
                  {chartData.map((entry, i) => (
                    <Cell key={entry.name} fill={`var(--chart-${(i % 5) + 1})`} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </Panel>
        <Panel title="Destinação ambiental" icon={ChartPie} tone="tech">
          {!destinationData.length ? (
            <Empty>Nenhum destino registrado para composição do gráfico.</Empty>
          ) : (
            <div>
              <ChartContainer config={chartConfig} className="mx-auto h-48 w-full">
                <PieChart>
                  <ChartTooltip content={<ChartTooltipContent nameKey="name" />} />
                  <Pie
                    data={destinationData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={52}
                    outerRadius={78}
                    paddingAngle={4}
                    strokeWidth={0}
                  >
                    {destinationData.map((entry) => (
                      <Cell key={entry.name} fill={`var(--color-${entry.name})`} />
                    ))}
                  </Pie>
                </PieChart>
              </ChartContainer>
              <div className="grid gap-2">
                {destinationData.map((entry) => (
                  <div
                    key={entry.name}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span
                        className="size-2 rounded-full"
                        style={{ backgroundColor: `var(--color-${entry.name})` }}
                      />
                      {DESTINATION_LABEL[entry.name as Destination]}
                    </span>
                    <span className="font-extrabold text-forest tabular-nums">
                      {num(entry.value)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </Panel>
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <Panel title="Ranking de cidadãos" icon={Trophy} tone="lime">
          {!ranking.data?.length ? (
            <Empty>Nenhum cidadão com descartes registrados.</Empty>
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
                {ranking.data.map((c, i) => (
                  <TableRow key={c.id}>
                    <TableCell>
                      <span
                        className={`grid size-7 place-items-center rounded-lg text-xs font-extrabold ${i < 3 ? "bg-lime/30 text-lime-foreground" : "bg-muted text-muted-foreground"}`}
                      >
                        {i + 1}
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="font-bold text-forest">{c.name}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">
                        {maskRa(c.ra ?? "")}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <Badge variant="secondary" className="tabular-nums">
                        {c.points}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {c.discard_count}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
        <Panel
          title="Peso e receita por categoria"
          icon={CircleDollarSign}
          tone="green"
          className="xl:col-span-2"
        >
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Material</TableHead>
                <TableHead className="text-right">Descartes</TableHead>
                <TableHead className="text-right">Peso</TableHead>
                <TableHead className="text-right">Preço/kg</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {s.map((r) => {
                const v = revenue(r.weight_kg, r.price_per_kg);
                return (
                  <TableRow key={r.category}>
                    <TableCell className="font-bold text-forest">
                      {categoryLabel(r.category ?? "")}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.discard_count}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {r.weight_kg != null ? `${num(r.weight_kg, 2)} kg` : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.price_per_kg != null ? brl(r.price_per_kg) : "—"}
                    </TableCell>
                    <TableCell className="text-right font-bold text-primary">
                      {v != null ? brl(v) : "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          <div className="mt-3 flex gap-2 rounded-lg bg-muted/55 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <Scale className="mt-0.5 size-3.5 shrink-0" />
            Valores aparecem apenas quando há pesagem registrada e preço configurado. Equivalências
            ambientais não são estimadas sem fatores documentados.
          </div>
        </Panel>
      </div>
      <Panel title="Histórico de descartes" icon={History} tone="default">
        {!history.data?.length ? (
          <Empty>Nenhum descarte registrado ainda.</Empty>
        ) : (
          <DiscardTable rows={history.data} />
        )}
      </Panel>
    </div>
  );
}

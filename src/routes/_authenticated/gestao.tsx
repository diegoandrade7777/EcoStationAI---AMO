import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Scale, Droplets, Recycle, Award } from "lucide-react";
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
import { DiscardTable, useStats } from "@/components/ecostation/data";
import {
  CATEGORY_LABEL,
  DESTINATION_LABEL,
  brl,
  dateTime,
  categoryLabel,
  isCategory,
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

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-extrabold">Gestão e ESG</h1>
        <p className="text-sm text-muted-foreground">
          Todos os indicadores são calculados a partir dos descartes registrados.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={Scale}
          label="Material processado"
          value={hasWeight ? `${num(totalWeight, 1)} kg` : "—"}
          hint={hasWeight ? undefined : "Sem pesagem registrada"}
        />
        <Kpi icon={Droplets} label="Encaminhados ao Lava & Seca" value={num(lava)} />
        <Kpi icon={Recycle} label="Descartes" value={num(discards)} />
        <Kpi icon={Award} label="EcoPoints distribuídos" value={num(points)} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <Panel title="Ranking de cidadãos" className="lg:col-span-1">
          {!ranking.data?.length ? (
            <Empty>Nenhum cidadão com descartes registrados.</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>#</TableHead>
                  <TableHead>Nome</TableHead>
                  <TableHead className="text-right">Pts</TableHead>
                  <TableHead className="text-right">Desc.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ranking.data.map((c, i) => (
                  <TableRow key={c.id}>
                    <TableCell>{i + 1}</TableCell>
                    <TableCell>
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-[11px] text-muted-foreground">{maskRa(c.ra ?? "")}</div>
                    </TableCell>
                    <TableCell className="text-right font-bold">{c.points}</TableCell>
                    <TableCell className="text-right">{c.discard_count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
        <Panel title="Peso e receita por categoria" className="lg:col-span-2">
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
                    <TableCell className="font-semibold">
                      {categoryLabel(r.category ?? "")}
                    </TableCell>
                    <TableCell className="text-right">{r.discard_count}</TableCell>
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
          <p className="mt-2 text-[11px] text-muted-foreground">
            Valores aparecem apenas quando há pesagem registrada e preço configurado pelos gestores.
          </p>
        </Panel>
      </div>
      <Panel title="Histórico de descartes">
        {!history.data?.length ? (
          <Empty>Nenhum descarte registrado ainda.</Empty>
        ) : (
          <DiscardTable rows={history.data} />
        )}
      </Panel>
    </div>
  );
}

import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  brl,
  categoryLabel,
  dateOnly,
  dateTime,
  DESTINATION_LABEL,
  num,
  revenue,
  toCsv,
  type Destination,
} from "./ecostation";

export interface Totals {
  operations: number;
  recycled: number;
  points: number;
  weight_kg: number | null;
  weighed: number;
  participants: number;
  blocked: number;
}
export interface CategoryMetric {
  category: string;
  operations: number;
  collected: number;
  points: number;
  weight_kg: number | null;
  weighed: number;
  price_per_kg: number | null;
}
export interface TimeMetric {
  period: string;
  operations: number;
  collected: number;
  points: number;
  weight_kg: number | null;
}
export interface StationMetric {
  id: string;
  name: string;
  status: string;
  operations: number;
  collected: number;
  points: number;
  weight_kg: number | null;
}
export type ReportDiscard = Tables<"discards"> & {
  citizens: { name: string; ra: string } | null;
  stations?: { name: string } | null;
  station_name?: string | null;
};
export interface Dashboard {
  totals: Totals;
  previous: Totals;
  categories: CategoryMetric[];
  days: TimeMetric[];
  months: TimeMetric[];
  destinations: { destination: string; operations: number }[];
  stations: StationMetric[];
  ranking: { id: string; name: string; ra: string; operations: number; points: number }[];
  recent: ReportDiscard[];
  citizens_registered: number;
  citizens_new: number;
  stations_registered: number;
  stations_active: number;
  stations_inactive: number;
  stations_maintenance: number;
}
export interface AnalyticsFilter {
  start: string;
  end: string;
  station: string;
}

export function dashboardOptions(filter: AnalyticsFilter) {
  return queryOptions({
    queryKey: ["dashboard", filter],
    refetchInterval: 30000,
    queryFn: async (): Promise<Dashboard> => {
      const { data, error } = await supabase.rpc("esg_dashboard", {
        _start: filter.start,
        _end: filter.end,
        ...(filter.station ? { _station_id: filter.station } : {}),
        _timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      if (error) throw error;
      return data as unknown as Dashboard;
    },
  });
}

/** Fetch complete export data in bounded pages; do not confuse the Data API limit with the total. */
export async function reportDiscards(
  filter: Partial<AnalyticsFilter>,
  citizenId?: string,
): Promise<ReportDiscard[]> {
  const rows: ReportDiscard[] = [];
  const select: string = "*, citizens(name,ra), stations(name)";
  for (let offset = 0; ; offset += 500) {
    let q = supabase
      .from("discards")
      .select(select)
      .order("created_at", { ascending: false })
      .order("id");
    if (filter.start) q = q.gte("created_at", filter.start);
    if (filter.end) q = q.lt("created_at", filter.end);
    if (filter.station) q = q.eq("station_id", filter.station);
    if (citizenId) q = q.eq("citizen_id", citizenId);
    const { data, error } = await q.range(offset, offset + 499).returns<ReportDiscard[]>();
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 500) return rows;
  }
}

export function weightLabel(weight: number | null, count: number) {
  return weight == null ? (count ? "Sem pesagem" : "0 kg") : `${num(weight, 2)} kg`;
}

export function reportCsv(
  d: Dashboard,
  rows: ReportDiscard[],
  period: string,
  station: string,
): string {
  type CsvRow = Record<string, string | number | null>;
  const row = (v: Partial<CsvRow>): CsvRow => ({
    tipo: "",
    periodo: period,
    estacao: station,
    indicador: "",
    valor: "",
    data: "",
    cidadao: "",
    ra: "",
    material: "",
    categoria: "",
    destino: "",
    operacoes: "",
    pontos: "",
    peso_kg: "",
    status: "",
    ...v,
  });
  const all: CsvRow[] = [
    row({ tipo: "indicador", indicador: "Operações", valor: d.totals.operations }),
    row({ tipo: "indicador", indicador: "Materiais encaminhados", valor: d.totals.recycled }),
    row({ tipo: "indicador", indicador: "EcoPoints", valor: d.totals.points }),
    row({ tipo: "indicador", indicador: "Peso medido (kg)", valor: d.totals.weight_kg }),
    row({
      tipo: "comparacao",
      indicador: "Operações período anterior",
      valor: d.previous.operations,
    }),
    row({ tipo: "comparacao", indicador: "EcoPoints período anterior", valor: d.previous.points }),
    ...d.categories.map((c) =>
      row({
        tipo: "material",
        categoria: categoryLabel(c.category),
        operacoes: c.collected,
        peso_kg: c.weight_kg,
        pontos: c.points,
      }),
    ),
    ...d.stations.map((s) =>
      row({
        tipo: "estacao",
        estacao: s.name,
        operacoes: s.operations,
        pontos: s.points,
        peso_kg: s.weight_kg,
        status: s.status,
      }),
    ),
    ...d.months.map((m) =>
      row({
        tipo: "evolucao_mensal",
        data: m.period,
        operacoes: m.collected,
        pontos: m.points,
        peso_kg: m.weight_kg,
      }),
    ),
    ...rows.map((r) =>
      row({
        tipo: "descarte",
        estacao: r.stations?.name ?? r.station_name ?? "Sem estação",
        data: r.created_at,
        cidadao: r.citizens?.name ?? "",
        ra: r.citizens?.ra ?? "",
        material: r.material,
        categoria: categoryLabel(r.category),
        destino: DESTINATION_LABEL[r.destination as Destination] ?? r.destination,
        pontos: r.points,
        peso_kg: r.weight_kg,
        status: r.status,
      }),
    ),
  ];
  return toCsv(all);
}

export async function reportPdf(
  d: Dashboard,
  rows: ReportDiscard[],
  period: string,
  station: string,
) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.text("EcoStation AI | Relatório ESG", 14, 20);
  doc.setFontSize(10);
  doc.text(`Período: ${period}`, 14, 29);
  doc.text(`Estação: ${station}`, 14, 35);
  doc.text(`Emitido em ${dateTime(new Date().toISOString())}`, 14, 41);
  doc.text("Dados registrados. Peso só inclui pesagens informadas.", 14, 47);
  let y = 53;
  const section = (title: string, head: string[], body: (string | number)[][]) => {
    if (y > 245) {
      doc.addPage();
      y = 18;
    }
    doc.setFontSize(12);
    doc.text(title, 14, y);
    autoTable(doc, {
      startY: y + 4,
      head: [head],
      body,
      theme: "grid",
      styles: { fontSize: 8 },
      margin: { top: 16, bottom: 18 },
    });
    const tableDoc = doc as unknown as { lastAutoTable?: { finalY: number } };
    y = (tableDoc.lastAutoTable?.finalY ?? y + 30) + 13;
  };
  section(
    "Indicadores e comparação",
    ["Indicador", "Período selecionado", "Período anterior"],
    [
      ["Operações", d.totals.operations, d.previous.operations],
      ["Materiais encaminhados", d.totals.recycled, d.previous.recycled],
      ["EcoPoints", d.totals.points, d.previous.points],
      [
        "Peso medido",
        weightLabel(d.totals.weight_kg, d.totals.recycled),
        weightLabel(d.previous.weight_kg, d.previous.recycled),
      ],
      ["Participantes", d.totals.participants, d.previous.participants],
      ["Bloqueados", d.totals.blocked, d.previous.blocked],
    ],
  );
  section(
    "Materiais coletados",
    ["Material", "Encaminhados", "Peso medido", "EcoPoints", "Receita estimada"],
    d.categories.map((c) => [
      categoryLabel(c.category),
      c.collected,
      weightLabel(c.weight_kg, c.collected),
      c.points,
      revenue(c.weight_kg, c.price_per_kg) != null
        ? brl(revenue(c.weight_kg, c.price_per_kg) ?? 0)
        : "Não disponível",
    ]),
  );
  section(
    "Desempenho das estações",
    ["Estação", "Operações", "EcoPoints", "Peso medido"],
    d.stations.map((s) => [s.name, s.operations, s.points, weightLabel(s.weight_kg, s.collected)]),
  );
  section(
    "Evolução mensal",
    ["Mês", "Materiais", "EcoPoints", "Peso medido"],
    d.months.map((m) => [m.period, m.collected, m.points, weightLabel(m.weight_kg, m.collected)]),
  );
  if (rows.length)
    section(
      "Histórico de operações",
      ["Data", "Cidadão", "Estação", "Material", "Destino", "Pts", "Peso"],
      rows.map((r) => [
        dateOnly(r.created_at),
        r.citizens?.name ?? "—",
        r.stations?.name ?? "—",
        r.material,
        DESTINATION_LABEL[r.destination as Destination] ?? r.destination,
        r.points,
        r.weight_kg == null ? "—" : `${num(r.weight_kg, 2)} kg`,
      ]),
    );
  else {
    doc.setFontSize(10);
    doc.text("Nenhuma operação registrada neste período.", 14, y);
  }
  for (let p = 1; p <= doc.getNumberOfPages(); p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.text(`${p} / ${doc.getNumberOfPages()}`, 185, 288);
  }
  doc.save(`ecostation-esg-${new Date().toISOString().slice(0, 10)}.pdf`);
}

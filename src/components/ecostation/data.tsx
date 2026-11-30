/* eslint-disable @typescript-eslint/no-explicit-any -- loosely typed rows from joined views and external payloads */
import { useQuery } from "@tanstack/react-query";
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
import {
  CATEGORY_LABEL,
  DESTINATION_LABEL,
  dateTime,
  categoryLabel,
  isCategory,
  type Destination,
} from "@/lib/ecostation";

export function useStats() {
  return useQuery({
    queryKey: ["category-stats"],
    queryFn: async () => (await supabase.from("category_stats").select("*")).data ?? [],
  });
}

export function DiscardTable({ rows }: { rows: any[] }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Data</TableHead>
          <TableHead>Usuário</TableHead>
          <TableHead>Material</TableHead>
          <TableHead>Categoria</TableHead>
          <TableHead>Destino</TableHead>
          <TableHead className="text-right">Pts</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((d) => (
          <TableRow key={d.id}>
            <TableCell className="whitespace-nowrap">{dateTime(d.created_at)}</TableCell>
            <TableCell className="font-semibold text-forest">{d.citizens?.name ?? "—"}</TableCell>
            <TableCell>{d.material}</TableCell>
            <TableCell>
              <Badge variant="secondary">{categoryLabel(d.category)}</Badge>
            </TableCell>
            <TableCell>{DESTINATION_LABEL[d.destination as Destination]}</TableCell>
            <TableCell className="text-right font-extrabold text-primary tabular-nums">
              {d.points}
            </TableCell>
            <TableCell>
              <Badge variant={d.status === "confirmado" ? "lime" : "destructive"}>{d.status}</Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

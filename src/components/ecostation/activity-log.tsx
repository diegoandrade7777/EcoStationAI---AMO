import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { History, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Panel, Empty } from "@/components/ecostation/kpi";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { dateTime } from "@/lib/ecostation";

const TABLES: Record<string, string> = {
  stations: "Estação",
  equipment: "Equipamento",
  material_rules: "Regra",
  citizens: "Cidadão",
  user_roles: "Permissão",
  app_settings: "Configuração",
};
const ACTIONS: Record<string, string> = {
  INSERT: "Criação",
  UPDATE: "Alteração",
  DELETE: "Exclusão",
};
const HIDDEN = new Set(["updated_at", "created_at", "last_seen_at"]);

type Data = Record<string, unknown> | null;
const show = (v: unknown) =>
  v == null || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v);

function changes(before: Data, after: Data): [string, string, string][] {
  const keys = [...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].filter(
    (k) => !HIDDEN.has(k),
  );
  return keys
    .filter((k) => !before || !after || show(before[k]) !== show(after[k]))
    .map((k) => [k, before ? show(before[k]) : "—", after ? show(after[k]) : "—"]);
}

export function ActivityLog() {
  const [table, setTable] = useState("todas");
  const [open, setOpen] = useState<string | null>(null);
  const log = useQuery({
    queryKey: ["activity", "list", table],
    queryFn: async () => {
      let q = supabase
        .from("activity_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (table !== "todas") q = q.eq("table_name", table);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });
  return (
    <Panel
      title="Histórico de atividades administrativas"
      icon={History}
      action={
        <Select value={table} onValueChange={setTable}>
          <SelectTrigger className="h-8 w-full sm:w-48" aria-label="Filtrar por tipo de registro">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todos os registros</SelectItem>
            {Object.entries(TABLES).map(([k, v]) => (
              <SelectItem key={k} value={k}>
                {v}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      }
    >
      {log.isLoading ? (
        <Empty>
          <Loader2 className="mx-auto size-5 animate-spin" />
        </Empty>
      ) : log.isError ? (
        <Empty>Não foi possível carregar o histórico.</Empty>
      ) : !log.data?.length ? (
        <Empty>Nenhuma atividade administrativa registrada.</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Data e horário</TableHead>
              <TableHead>Quem</TableHead>
              <TableHead>Ação</TableHead>
              <TableHead>Registro</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {log.data.map((a) => {
              const before = a.before_data as Data;
              const after = a.after_data as Data;
              const label = show(
                (after ?? before)?.["name"] ??
                  (after ?? before)?.["category"] ??
                  (after ?? before)?.["role"] ??
                  a.record_id,
              );
              return (
                <Fragment key={a.id}>
                  <TableRow>
                    <TableCell className="text-xs whitespace-nowrap">
                      {dateTime(a.created_at)}
                    </TableCell>
                    <TableCell className="max-w-48 truncate">
                      {a.actor_email ?? "Sistema"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          a.action === "DELETE"
                            ? "destructive"
                            : a.action === "INSERT"
                              ? "lime"
                              : "secondary"
                        }
                      >
                        {ACTIONS[a.action] ?? a.action}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <span className="font-semibold text-forest">
                        {TABLES[a.table_name] ?? a.table_name}
                      </span>{" "}
                      · {label}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setOpen(open === a.id ? null : a.id)}
                      >
                        {open === a.id ? "Ocultar" : "Antes e depois"}
                      </Button>
                    </TableCell>
                  </TableRow>
                  {open === a.id && (
                    <TableRow>
                      <TableCell colSpan={5} className="bg-muted/50">
                        <div className="grid grid-cols-[minmax(90px,auto)_1fr_1fr] gap-x-4 gap-y-1 text-xs">
                          <span className="font-bold">Campo</span>
                          <span className="font-bold">Antes</span>
                          <span className="font-bold">Depois</span>
                          {changes(before, after).map(([k, b, n]) => (
                            <Fragment key={k}>
                              <span className="font-mono text-muted-foreground">{k}</span>
                              <span className="break-all">{b}</span>
                              <span className="break-all">{n}</span>
                            </Fragment>
                          ))}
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

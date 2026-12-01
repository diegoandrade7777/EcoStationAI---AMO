import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Wrench, Plus, Pencil, Trash2, Loader2, Search, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Panel, Empty } from "@/components/ecostation/kpi";
import { useEquipment, useStations, dbError } from "./queries";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EQUIPMENT_STATUS,
  EQUIPMENT_STATUS_LABEL,
  dateOnly,
  maintenanceAlert,
} from "@/lib/ecostation";

type Equipment = Tables<"equipment">;

export const ALERT_LABEL = {
  defeito: "Com defeito",
  manutencao: "Em manutenção",
  vencida: "Manutenção vencida",
  proxima: "Manutenção próxima",
} as const;

export function EquipmentManager({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const equipment = useEquipment();
  const stations = useStations();
  const [q, setQ] = useState("");
  const [station, setStation] = useState("todas");
  const [editing, setEditing] = useState<Equipment | "new" | null>(null);
  const [deleting, setDeleting] = useState<Equipment | null>(null);
  const nameOf = (id: string) => stations.data?.find((s) => s.id === id)?.name ?? "—";
  const all = equipment.data ?? [];
  const rows = all
    .filter((e) => station === "todas" || e.station_id === station)
    .filter((e) => !q || `${e.name} ${e.identifier}`.toLowerCase().includes(q.toLowerCase()));
  const alerts = all.filter((e) => maintenanceAlert(e.status, e.next_maintenance));
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["equipment"] });
    void qc.invalidateQueries({ queryKey: ["activity"] });
  };
  async function remove() {
    if (!deleting) return;
    const { error } = await supabase.from("equipment").delete().eq("id", deleting.id);
    if (error) return void toast.error(dbError(error));
    toast.success("Equipamento removido.");
    setDeleting(null);
    refresh();
  }
  return (
    <div className="space-y-4">
      {alerts.length > 0 && (
        <div className="rounded-xl border border-warning/30 bg-warning-soft p-3 text-sm text-warning-foreground">
          <div className="mb-1 flex items-center gap-2 font-bold">
            <AlertTriangle className="size-4" /> {alerts.length} equipamento(s) precisam de atenção
          </div>
          {alerts.map((e) => (
            <div key={e.id} className="text-xs">
              {e.name} ({nameOf(e.station_id)}) ·{" "}
              {ALERT_LABEL[maintenanceAlert(e.status, e.next_maintenance)!]}
              {e.next_maintenance ? ` · prevista para ${dateOnly(e.next_maintenance)}` : ""}
            </div>
          ))}
        </div>
      )}
      <Panel
        title={`Equipamentos · ${all.length}`}
        icon={Wrench}
        tone="tech"
        action={
          isAdmin ? (
            <Button size="sm" onClick={() => setEditing("new")} disabled={!stations.data?.length}>
              <Plus /> Novo equipamento
            </Button>
          ) : undefined
        }
      >
        <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]">
          <div className="relative">
            <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
            <Input
              className="pl-8"
              placeholder="Pesquisar por nome ou identificação"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select value={station} onValueChange={setStation}>
            <SelectTrigger aria-label="Filtrar por estação">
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
        {equipment.isLoading ? (
          <Empty>
            <Loader2 className="mx-auto size-5 animate-spin" />
          </Empty>
        ) : !rows.length ? (
          <Empty>
            {all.length
              ? "Nenhum equipamento corresponde aos filtros."
              : stations.data?.length
                ? "Nenhum equipamento cadastrado."
                : "Cadastre uma estação antes de adicionar equipamentos."}
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Equipamento</TableHead>
                <TableHead>Estação</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Última manut.</TableHead>
                <TableHead>Próxima manut.</TableHead>
                <TableHead>Observações</TableHead>
                {isAdmin && <TableHead className="text-right">Ações</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e) => {
                const a = maintenanceAlert(e.status, e.next_maintenance);
                return (
                  <TableRow key={e.id}>
                    <TableCell>
                      <div className="font-semibold text-forest">{e.name}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        {e.identifier || "—"}
                      </div>
                    </TableCell>
                    <TableCell>{nameOf(e.station_id)}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          e.status === "operacional"
                            ? "lime"
                            : e.status === "defeito"
                              ? "destructive"
                              : e.status === "manutencao"
                                ? "warning"
                                : "outline"
                        }
                      >
                        {EQUIPMENT_STATUS_LABEL[e.status]}
                      </Badge>
                    </TableCell>
                    <TableCell>{dateOnly(e.last_maintenance)}</TableCell>
                    <TableCell
                      className={
                        a === "vencida" || a === "proxima"
                          ? "font-bold text-warning-foreground"
                          : ""
                      }
                    >
                      {dateOnly(e.next_maintenance)}
                    </TableCell>
                    <TableCell className="max-w-56 truncate text-xs" title={e.notes}>
                      {e.notes || "—"}
                    </TableCell>
                    {isAdmin && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Editar ${e.name}`}
                            onClick={() => setEditing(e)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Remover ${e.name}`}
                            onClick={() => setDeleting(e)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>
      {editing && (
        <EquipmentForm
          item={editing === "new" ? null : editing}
          stations={stations.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              O equipamento será removido permanentemente. A ação fica registrada no histórico de
              atividades.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void remove()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EquipmentForm({
  item,
  stations,
  onClose,
  onSaved,
}: {
  item: Equipment | null;
  stations: { id: string; name: string }[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    name: item?.name ?? "",
    station_id: item?.station_id ?? stations[0]?.id ?? "",
    identifier: item?.identifier ?? "",
    status: item?.status ?? "operacional",
    last_maintenance: item?.last_maintenance ?? "",
    next_maintenance: item?.next_maintenance ?? "",
    notes: item?.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim() || !f.station_id) return void toast.error("Informe nome e estação.");
    if (f.last_maintenance && f.next_maintenance && f.next_maintenance < f.last_maintenance)
      return void toast.error("A próxima manutenção deve ser posterior à última.");
    setSaving(true);
    const payload = {
      name: f.name.trim().slice(0, 120),
      station_id: f.station_id,
      identifier: f.identifier.trim().slice(0, 80),
      status: f.status,
      last_maintenance: f.last_maintenance || null,
      next_maintenance: f.next_maintenance || null,
      notes: f.notes.trim().slice(0, 1000),
      updated_at: new Date().toISOString(),
    };
    const { error } = item
      ? await supabase.from("equipment").update(payload).eq("id", item.id)
      : await supabase.from("equipment").insert(payload);
    setSaving(false);
    if (error) return void toast.error(dbError(error));
    toast.success(item ? "Equipamento atualizado." : "Equipamento cadastrado.");
    onSaved();
    onClose();
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{item ? `Editar ${item.name}` : "Novo equipamento"}</DialogTitle>
          <DialogDescription>Dados do equipamento e cronograma de manutenção.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="eq-name">Nome *</Label>
            <Input
              id="eq-name"
              value={f.name}
              onChange={(e) => set("name")(e.target.value)}
              required
              maxLength={120}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="eq-id">Identificação</Label>
            <Input
              id="eq-id"
              value={f.identifier}
              onChange={(e) => set("identifier")(e.target.value)}
              maxLength={80}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="eq-station">Estação *</Label>
            <Select value={f.station_id} onValueChange={set("station_id")}>
              <SelectTrigger id="eq-station">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {stations.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="eq-status">Status operacional</Label>
            <Select value={f.status} onValueChange={set("status")}>
              <SelectTrigger id="eq-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {EQUIPMENT_STATUS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {EQUIPMENT_STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="eq-last">Última manutenção</Label>
            <Input
              id="eq-last"
              type="date"
              value={f.last_maintenance}
              onChange={(e) => set("last_maintenance")(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="eq-next">Próxima manutenção</Label>
            <Input
              id="eq-next"
              type="date"
              value={f.next_maintenance}
              onChange={(e) => set("next_maintenance")(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="eq-notes">Observações</Label>
            <Textarea
              id="eq-notes"
              rows={3}
              value={f.notes}
              onChange={(e) => set("notes")(e.target.value)}
              maxLength={1000}
            />
          </div>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />} Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

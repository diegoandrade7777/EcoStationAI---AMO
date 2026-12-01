import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Building2,
  Plus,
  Pencil,
  Trash2,
  Eye,
  Power,
  Search,
  MapPin,
  Loader2,
  Map as MapIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Panel, Empty } from "@/components/ecostation/kpi";
import { StationMap } from "@/components/ecostation/station-map";
import { useEquipment, useLatest, useSettings, useStations, dbError } from "./queries";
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
import { Progress } from "@/components/ui/progress";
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
  DEFAULT_ALERT_THRESHOLD,
  DESTINATION_LABEL,
  EQUIPMENT_STATUS_LABEL,
  STATION_STATUS,
  STATION_STATUS_LABEL,
  dateTime,
  isAlert,
  isStationOnline,
  num,
  validCoords,
  type Destination,
} from "@/lib/ecostation";

type Station = Tables<"stations">;

export function statusVariant(s: string): "lime" | "warning" | "outline" {
  return s === "ativa" ? "lime" : s === "manutencao" ? "warning" : "outline";
}

export function StationsManager({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const stations = useStations();
  const latest = useLatest();
  const threshold = useSettings().data?.alert_threshold ?? DEFAULT_ALERT_THRESHOLD;
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("todos");
  const [loc, setLoc] = useState("todas");
  const [sort, setSort] = useState("nome");
  const [editing, setEditing] = useState<Station | "new" | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Station | null>(null);
  const [busy, setBusy] = useState(false);

  const all = stations.data ?? [];
  const locations = useMemo(
    () => [...new Set(all.map((s) => s.location).filter(Boolean))].sort(),
    [all],
  );
  const rows = all
    .filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()))
    .filter((s) => status === "todos" || s.status === status)
    .filter((s) => loc === "todas" || s.location === loc)
    .sort((a, b) =>
      sort === "nome"
        ? a.name.localeCompare(b.name)
        : sort === "recentes"
          ? b.created_at.localeCompare(a.created_at)
          : a.created_at.localeCompare(b.created_at),
    );

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["stations"] });
    void qc.invalidateQueries({ queryKey: ["stations-min"] });
    void qc.invalidateQueries({ queryKey: ["activity"] });
  };

  async function toggle(s: Station) {
    const next = s.status === "ativa" ? "inativa" : "ativa";
    const { error } = await supabase.from("stations").update({ status: next }).eq("id", s.id);
    if (error) return void toast.error(dbError(error));
    toast.success(`Estação ${next === "ativa" ? "ativada" : "desativada"}.`);
    refresh();
  }
  async function remove() {
    if (!deleting) return;
    setBusy(true);
    const { error } = await supabase.from("stations").delete().eq("id", deleting.id);
    setBusy(false);
    if (error) return void toast.error(dbError(error));
    toast.success("Estação excluída.");
    setDeleting(null);
    refresh();
  }

  return (
    <Panel
      title={`Estações cadastradas · ${all.length}`}
      icon={Building2}
      tone="green"
      action={
        isAdmin ? (
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus /> Nova estação
          </Button>
        ) : undefined
      }
    >
      <div className="mb-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_160px_180px_170px]">
        <div className="relative">
          <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Pesquisar por nome"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Pesquisar estação por nome"
          />
        </div>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {STATION_STATUS.map((s) => (
              <SelectItem key={s} value={s}>
                {STATION_STATUS_LABEL[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={loc} onValueChange={setLoc}>
          <SelectTrigger aria-label="Filtrar por localização">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as localizações</SelectItem>
            {locations.map((l) => (
              <SelectItem key={l} value={l}>
                {l}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sort} onValueChange={setSort}>
          <SelectTrigger aria-label="Ordenar">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="nome">Nome (A–Z)</SelectItem>
            <SelectItem value="recentes">Cadastro mais recente</SelectItem>
            <SelectItem value="antigas">Cadastro mais antigo</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {stations.isLoading ? (
        <Empty>
          <Loader2 className="mx-auto size-5 animate-spin" />
        </Empty>
      ) : stations.isError ? (
        <Empty>Não foi possível carregar as estações.</Empty>
      ) : !rows.length ? (
        <Empty>
          {all.length ? "Nenhuma estação corresponde aos filtros." : "Nenhuma estação cadastrada."}
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Nome</TableHead>
              <TableHead>Localização</TableHead>
              <TableHead>Ocupação máx.</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Cadastro</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((st) => {
              const reads = (latest.data ?? []).filter((r) => r.station_id === st.id);
              const max = reads.length ? Math.max(...reads.map((r) => r.fill_percent ?? 0)) : null;
              return (
                <TableRow key={st.id}>
                  <TableCell>
                    <div className="font-semibold text-forest">{st.name}</div>
                    <div className="text-[11px] text-muted-foreground">
                      {isStationOnline(st.last_seen_at) ? "online" : "sem sinal"}
                      {st.responsible ? ` · ${st.responsible}` : ""}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>{st.location || "—"}</div>
                    {validCoords(st.latitude, st.longitude) && (
                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                        <MapPin className="size-3" /> {num(st.latitude!, 5)},{" "}
                        {num(st.longitude!, 5)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="w-40">
                    {max == null ? (
                      <span className="text-xs text-muted-foreground">Sem leituras</span>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Progress
                          value={max}
                          className="h-2"
                          indicatorClassName={isAlert(max, threshold) ? "bg-warning" : ""}
                        />
                        <span className="text-xs font-bold tabular-nums">{num(max)}%</span>
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(st.status)}>
                      {STATION_STATUS_LABEL[st.status] ?? st.status}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs whitespace-nowrap">
                    {dateTime(st.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Detalhes de ${st.name}`}
                        onClick={() => setViewing(st.id)}
                      >
                        <Eye />
                      </Button>
                      {isAdmin && (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Editar ${st.name}`}
                            onClick={() => setEditing(st)}
                          >
                            <Pencil />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`${st.status === "ativa" ? "Desativar" : "Ativar"} ${st.name}`}
                            title={st.status === "ativa" ? "Desativar" : "Ativar"}
                            onClick={() => toggle(st)}
                          >
                            <Power className={st.status === "ativa" ? "text-primary" : ""} />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            aria-label={`Excluir ${st.name}`}
                            onClick={() => setDeleting(st)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        </>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {editing && (
        <StationForm
          station={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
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
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir a estação “{deleting?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação não pode ser desfeita. Os equipamentos vinculados serão removidos junto. Se
              a estação já tiver descartes ou leituras de sensores, a exclusão será bloqueada para
              preservar o histórico — nesse caso, desative-a.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                void remove();
              }}
              disabled={busy}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {busy && <Loader2 className="animate-spin" />} Excluir estação
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

export function StationForm({
  station,
  onClose,
  onSaved,
}: {
  station: Station | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    name: station?.name ?? "",
    address: station?.address ?? "",
    location: station?.location ?? "",
    latitude: station?.latitude != null ? String(station.latitude) : "",
    longitude: station?.longitude != null ? String(station.longitude) : "",
    responsible: station?.responsible ?? "",
    description: station?.description ?? "",
    status: station?.status ?? "inativa",
  });
  const [saving, setSaving] = useState(false);
  const [pick, setPick] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));
  const lat = f.latitude.trim() === "" ? null : Number(f.latitude.replace(",", "."));
  const lng = f.longitude.trim() === "" ? null : Number(f.longitude.replace(",", "."));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return void toast.error("Informe o nome da estação.");
    if ((lat == null) !== (lng == null))
      return void toast.error("Informe latitude e longitude juntas.");
    if (lat != null && (!Number.isFinite(lat) || !validCoords(lat, lng)))
      return void toast.error(
        "Coordenadas inválidas: latitude entre -90 e 90, longitude entre -180 e 180.",
      );
    setSaving(true);
    const payload = {
      name: f.name.trim().slice(0, 120),
      address: f.address.trim().slice(0, 240),
      location: f.location.trim().slice(0, 120),
      latitude: lat,
      longitude: lng,
      responsible: f.responsible.trim().slice(0, 120),
      description: f.description.trim().slice(0, 1000),
      status: f.status,
    };
    const { error } = station
      ? await supabase.from("stations").update(payload).eq("id", station.id)
      : await supabase.from("stations").insert(payload);
    setSaving(false);
    if (error) return void toast.error(dbError(error));
    toast.success(station ? "Estação atualizada." : "Estação cadastrada.");
    onSaved();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{station ? `Editar ${station.name}` : "Nova estação"}</DialogTitle>
          <DialogDescription>
            {station
              ? "Altere os dados e salve; o histórico da estação é mantido."
              : "Preencha os dados da nova estação."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <Field label="Nome *" id="st-name">
            <Input
              id="st-name"
              value={f.name}
              onChange={(e) => set("name")(e.target.value)}
              required
              maxLength={120}
            />
          </Field>
          <Field label="Status" id="st-status">
            <Select value={f.status} onValueChange={set("status")}>
              <SelectTrigger id="st-status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {STATION_STATUS.map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATION_STATUS_LABEL[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <Field label="Endereço" id="st-address" wide>
            <Input
              id="st-address"
              value={f.address}
              onChange={(e) => set("address")(e.target.value)}
              maxLength={240}
            />
          </Field>
          <Field label="Localização (unidade, bloco, cidade)" id="st-loc">
            <Input
              id="st-loc"
              value={f.location}
              onChange={(e) => set("location")(e.target.value)}
              maxLength={120}
            />
          </Field>
          <Field label="Responsável" id="st-resp">
            <Input
              id="st-resp"
              value={f.responsible}
              onChange={(e) => set("responsible")(e.target.value)}
              maxLength={120}
            />
          </Field>
          <Field label="Latitude" id="st-lat">
            <Input
              id="st-lat"
              inputMode="decimal"
              placeholder="-23.55052"
              value={f.latitude}
              onChange={(e) => set("latitude")(e.target.value)}
            />
          </Field>
          <Field label="Longitude" id="st-lng">
            <Input
              id="st-lng"
              inputMode="decimal"
              placeholder="-46.63331"
              value={f.longitude}
              onChange={(e) => set("longitude")(e.target.value)}
            />
          </Field>
          <div className="sm:col-span-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setPick((p) => !p)}>
              <MapIcon /> {pick ? "Fechar mapa" : "Escolher no mapa"}
            </Button>
            {pick && (
              <div className="mt-2">
                <p className="mb-1 text-[11px] text-muted-foreground">
                  Clique no mapa para definir as coordenadas.
                </p>
                <StationMap
                  className="h-64"
                  pickMode
                  stations={
                    validCoords(lat, lng)
                      ? [
                          {
                            id: "edit",
                            name: f.name || "Nova estação",
                            status: f.status,
                            latitude: lat,
                            longitude: lng,
                          },
                        ]
                      : []
                  }
                  onPick={(a, b) => {
                    set("latitude")(a.toFixed(6));
                    set("longitude")(b.toFixed(6));
                  }}
                />
              </div>
            )}
          </div>
          <Field label="Descrição" id="st-desc" wide>
            <Textarea
              id="st-desc"
              rows={3}
              value={f.description}
              onChange={(e) => set("description")(e.target.value)}
              maxLength={1000}
            />
          </Field>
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

function Field({
  label,
  id,
  wide,
  children,
}: {
  label: string;
  id: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`grid gap-1.5 ${wide ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

export function StationDetails({
  id,
  onClose,
  onEdit,
}: {
  id: string | null;
  onClose: () => void;
  onEdit?: ((s: Station) => void) | undefined;
}) {
  const stations = useStations();
  const latest = useLatest();
  const equipment = useEquipment();
  const st = stations.data?.find((s) => s.id === id) ?? null;
  const counts = useQuery({
    queryKey: ["station-counts", id],
    enabled: !!id,
    queryFn: async () => {
      const { data } = await supabase
        .from("discards")
        .select("points")
        .eq("station_id", id!)
        .limit(10000);
      return { ops: data?.length ?? 0, points: (data ?? []).reduce((a, d) => a + d.points, 0) };
    },
  });
  const reads = (latest.data ?? []).filter((r) => r.station_id === id);
  const eq = (equipment.data ?? []).filter((e) => e.station_id === id);
  return (
    <Dialog open={!!id} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
        {st && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                {st.name}
                <Badge variant={statusVariant(st.status)}>
                  {STATION_STATUS_LABEL[st.status] ?? st.status}
                </Badge>
              </DialogTitle>
              <DialogDescription>{st.description || "Sem descrição cadastrada."}</DialogDescription>
            </DialogHeader>
            <dl className="grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
              {[
                ["Endereço", st.address || "—"],
                ["Localização", st.location || "—"],
                ["Responsável", st.responsible || "—"],
                [
                  "Coordenadas",
                  validCoords(st.latitude, st.longitude)
                    ? `${st.latitude}, ${st.longitude}`
                    : "Não informadas",
                ],
                ["Conexão", isStationOnline(st.last_seen_at) ? "Online" : "Sem sinal"],
                ["Último sinal", st.last_seen_at ? dateTime(st.last_seen_at) : "—"],
                ["Operações", counts.data ? num(counts.data.ops) : "…"],
                ["EcoPoints distribuídos", counts.data ? num(counts.data.points) : "…"],
                ["Cadastro", dateTime(st.created_at)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-bold text-muted-foreground uppercase">{k}</dt>
                  <dd className="font-medium text-forest">{v}</dd>
                </div>
              ))}
              <div className="sm:col-span-2">
                <dt className="text-[11px] font-bold text-muted-foreground uppercase">
                  ID para os sensores
                </dt>
                <dd>
                  <code className="text-xs break-all">{st.id}</code>
                </dd>
              </div>
            </dl>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border p-3 text-xs">
                <div className="mb-1 font-bold">Telemetria atual</div>
                {reads.length
                  ? reads.map((r) => (
                      <div key={r.id}>
                        {DESTINATION_LABEL[r.compartment as Destination] ?? r.compartment}:{" "}
                        {num(r.fill_percent ?? 0)}%
                      </div>
                    ))
                  : "Nenhuma leitura recebida."}
              </div>
              <div className="rounded-lg border p-3 text-xs">
                <div className="mb-1 font-bold">Equipamentos ({eq.length})</div>
                {eq.length
                  ? eq.map((e) => (
                      <div key={e.id}>
                        {e.name} · {EQUIPMENT_STATUS_LABEL[e.status]}
                      </div>
                    ))
                  : "Nenhum equipamento vinculado."}
              </div>
            </div>
            {onEdit && (
              <DialogFooter>
                <Button onClick={() => onEdit(st)}>
                  <Pencil /> Editar estação
                </Button>
              </DialogFooter>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

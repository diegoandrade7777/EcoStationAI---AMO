import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, Loader2, Plus, Search, UsersRound } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Panel, Empty } from "@/components/ecostation/kpi";
import { DiscardTable } from "@/components/ecostation/data";
import { dbError } from "./queries";
import { reportDiscards } from "@/lib/analytics";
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
  Dialog,
  DialogContent,
  DialogDescription,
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
import { dateTime, num } from "@/lib/ecostation";

type Citizen = {
  id: string;
  ra: string;
  name: string;
  status: string;
  points: number;
  discards: number;
  created_at: string | null;
};

export function CitizensManager({ isAdmin }: { isAdmin: boolean }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [ra, setRa] = useState("");
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<Citizen | null>(null);
  const [toggling, setToggling] = useState<Citizen | null>(null);
  const citizens = useQuery({
    queryKey: ["citizens"],
    queryFn: async (): Promise<Citizen[]> => {
      const { data, error } = await supabase
        .from("citizen_balances")
        .select("*")
        .order("name")
        .limit(1000);
      if (error) throw error;
      return data.map((c) => ({
        id: c.id ?? "",
        ra: c.ra ?? "",
        name: c.name ?? "",
        status: c.status ?? "",
        points: c.points ?? 0,
        discards: c.discard_count ?? 0,
        created_at: c.created_at,
      }));
    },
  });
  const all = citizens.data ?? [];
  const term = q.trim().toLowerCase();
  const rows = term
    ? all.filter((c) => c.name.toLowerCase().includes(term) || c.ra.toLowerCase().includes(term))
    : all;
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["citizens"] });
    void qc.invalidateQueries({ queryKey: ["dashboard"] });
    void qc.invalidateQueries({ queryKey: ["activity"] });
  };
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const r = ra.trim();
    const n = name.trim();
    if (!/^[A-Za-z0-9._-]{3,30}$/.test(r))
      return void toast.error("ID/RA deve ter de 3 a 30 letras ou números.");
    if (n.length < 2 || n.length > 120)
      return void toast.error("Informe um nome entre 2 e 120 caracteres.");
    setSaving(true);
    const { error } = await supabase.from("citizens").insert({ ra: r, name: n });
    setSaving(false);
    if (error)
      return void toast.error(
        error.code === "23505" ? "Já existe um cidadão com este ID/RA." : dbError(error),
      );
    toast.success("Cidadão cadastrado.");
    setRa("");
    setName("");
    refresh();
  }
  async function toggle() {
    if (!toggling) return;
    const next = toggling.status === "ativo" ? "bloqueado" : "ativo";
    const { error } = await supabase
      .from("citizens")
      .update({ status: next })
      .eq("id", toggling.id);
    if (error) return void toast.error(dbError(error));
    toast.success(next === "ativo" ? "Cidadão reativado." : "Cidadão bloqueado.");
    setToggling(null);
    refresh();
  }
  return (
    <Panel title={`Cidadãos cadastrados · ${all.length}`} icon={UsersRound} tone="lime">
      <div className="mb-3 grid gap-2 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="relative">
          <Search className="absolute top-2.5 left-2.5 size-4 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Pesquisar por nome ou RA"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Pesquisar cidadão por nome ou RA"
          />
        </div>
        <form onSubmit={add} className="grid grid-cols-[110px_minmax(0,1fr)_auto] gap-2">
          <Input
            placeholder="ID/RA"
            value={ra}
            onChange={(e) => setRa(e.target.value)}
            required
            maxLength={30}
            aria-label="ID ou RA do novo cidadão"
          />
          <Input
            placeholder="Nome"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={120}
            aria-label="Nome do novo cidadão"
          />
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="animate-spin" /> : <Plus />} Cadastrar
          </Button>
        </form>
      </div>
      {citizens.isLoading ? (
        <Empty>
          <Loader2 className="mx-auto size-5 animate-spin" />
        </Empty>
      ) : citizens.isError ? (
        <Empty>Não foi possível carregar os cidadãos.</Empty>
      ) : !rows.length ? (
        <Empty>
          {all.length ? "Nenhum cidadão corresponde à pesquisa." : "Nenhum cidadão cadastrado."}
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID/RA</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead className="text-right">Atividades</TableHead>
              <TableHead className="text-right">EcoPoints</TableHead>
              <TableHead>Situação</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-mono text-xs">{c.ra}</TableCell>
                <TableCell className="font-semibold text-forest">{c.name}</TableCell>
                <TableCell className="text-right tabular-nums">{num(c.discards)}</TableCell>
                <TableCell className="text-right font-bold tabular-nums">{num(c.points)}</TableCell>
                <TableCell>
                  <Badge variant={c.status === "ativo" ? "lime" : "destructive"}>
                    {c.status === "ativo" ? "Ativo" : "Bloqueado"}
                  </Badge>
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="ghost" onClick={() => setViewing(c)}>
                      <Eye /> Histórico
                    </Button>
                    {isAdmin && (
                      <Button size="sm" variant="outline" onClick={() => setToggling(c)}>
                        {c.status === "ativo" ? "Bloquear" : "Reativar"}
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <CitizenHistory citizen={viewing} onClose={() => setViewing(null)} />
      <AlertDialog open={!!toggling} onOpenChange={(o) => !o && setToggling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {toggling?.status === "ativo" ? "Bloquear" : "Reativar"} {toggling?.name}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {toggling?.status === "ativo"
                ? "Cidadãos bloqueados não conseguem registrar descartes no Totem. O saldo e o histórico são mantidos."
                : "O cidadão volta a poder registrar descartes no Totem."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void toggle()}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

function CitizenHistory({ citizen, onClose }: { citizen: Citizen | null; onClose: () => void }) {
  const history = useQuery({
    queryKey: ["citizen-history", citizen?.id],
    enabled: !!citizen,
    queryFn: () => reportDiscards({}, citizen!.id),
  });
  return (
    <Dialog open={!!citizen} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-4xl">
        {citizen && (
          <>
            <DialogHeader>
              <DialogTitle>{citizen.name}</DialogTitle>
              <DialogDescription>
                RA {citizen.ra} · {num(citizen.points)} EcoPoints · {num(citizen.discards)}{" "}
                atividade(s)
                {citizen.created_at ? ` · cadastro em ${dateTime(citizen.created_at)}` : ""}
              </DialogDescription>
            </DialogHeader>
            {history.isLoading ? (
              <Empty>
                <Loader2 className="mx-auto size-5 animate-spin" />
              </Empty>
            ) : history.isError ? (
              <Empty>Não foi possível carregar o histórico.</Empty>
            ) : !history.data?.length ? (
              <Empty>Este cidadão ainda não registrou descartes.</Empty>
            ) : (
              <DiscardTable rows={history.data} />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

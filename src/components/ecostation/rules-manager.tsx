import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Panel, Empty } from "@/components/ecostation/kpi";
import { dbError } from "./queries";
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
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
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
  CATEGORIES,
  DESTINATIONS,
  DESTINATION_LABEL,
  brl,
  categoryLabel,
  dateTime,
  type Destination,
} from "@/lib/ecostation";

type Rule = Tables<"material_rules">;

export function RulesManager() {
  const qc = useQueryClient();
  const rules = useQuery({
    queryKey: ["rules"],
    queryFn: async () => {
      const { data, error } = await supabase.from("material_rules").select("*").order("category");
      if (error) throw error;
      return data;
    },
  });
  const [editing, setEditing] = useState<Rule | "new" | null>(null);
  const [deleting, setDeleting] = useState<Rule | null>(null);
  const all = rules.data ?? [];
  const missing = CATEGORIES.filter((c) => !all.some((r) => r.category === c));
  const refresh = () => void qc.invalidateQueries();

  async function setActive(r: Rule, active: boolean) {
    const { error } = await supabase
      .from("material_rules")
      .update({ active, updated_at: new Date().toISOString() })
      .eq("category", r.category);
    if (error) return void toast.error(dbError(error));
    toast.success(
      active ? "Regra ativada." : "Regra desativada: o Totem deixa de aceitar este material.",
    );
    refresh();
  }
  async function remove() {
    if (!deleting) return;
    const { error } = await supabase
      .from("material_rules")
      .delete()
      .eq("category", deleting.category);
    if (error) return void toast.error(dbError(error));
    toast.success("Regra removida.");
    setDeleting(null);
    refresh();
  }
  return (
    <Panel
      title="Regras de classificação, destino e EcoPoints"
      icon={SlidersHorizontal}
      tone="green"
      action={
        <Button
          size="sm"
          disabled={!missing.length}
          title={missing.length ? undefined : "Todas as categorias já possuem regra"}
          onClick={() => setEditing("new")}
        >
          <Plus /> Nova regra
        </Button>
      }
    >
      {rules.isLoading ? (
        <Empty>
          <Loader2 className="mx-auto size-5 animate-spin" />
        </Empty>
      ) : rules.isError ? (
        <Empty>Não foi possível carregar as regras.</Empty>
      ) : !all.length ? (
        <Empty>Nenhuma regra cadastrada. Sem regras, o Totem não registra descartes.</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Categoria</TableHead>
              <TableHead>Destino</TableHead>
              <TableHead className="text-right">EcoPoints</TableHead>
              <TableHead className="text-right">Preço/kg</TableHead>
              <TableHead>Ativa</TableHead>
              <TableHead>Atualizada</TableHead>
              <TableHead className="text-right">Ações</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {all.map((r) => (
              <TableRow key={r.category}>
                <TableCell className="font-semibold text-forest">
                  {categoryLabel(r.category)}
                </TableCell>
                <TableCell>
                  {r.destination ? (
                    (DESTINATION_LABEL[r.destination as Destination] ?? r.destination)
                  ) : (
                    <Badge variant="warning">Não configurado</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right font-bold tabular-nums">
                  {r.points ?? <Badge variant="warning">Não configurado</Badge>}
                </TableCell>
                <TableCell className="text-right">
                  {r.price_per_kg != null ? brl(r.price_per_kg) : "—"}
                </TableCell>
                <TableCell>
                  <Switch
                    checked={r.active}
                    onCheckedChange={(v) => void setActive(r, v)}
                    aria-label={`Regra de ${categoryLabel(r.category)} ativa`}
                  />
                </TableCell>
                <TableCell className="text-xs whitespace-nowrap">
                  {dateTime(r.updated_at)}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Editar regra de ${categoryLabel(r.category)}`}
                      onClick={() => setEditing(r)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={`Remover regra de ${categoryLabel(r.category)}`}
                      onClick={() => setDeleting(r)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <p className="mt-2 text-[11px] text-muted-foreground">
        O Totem só registra descartes de categorias com regra ativa, destino e EcoPoints
        configurados. Os pontos são sempre calculados no servidor a partir destas regras.
      </p>
      {editing && (
        <RuleForm
          rule={editing === "new" ? null : editing}
          missing={missing}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
      <AlertDialog open={!!deleting} onOpenChange={(o) => !o && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Remover a regra de {deleting ? categoryLabel(deleting.category) : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Sem regra, o Totem deixa de aceitar este material. Se já houver descartes desta
              categoria, a remoção é bloqueada para preservar o histórico — nesse caso, desative a
              regra.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => void remove()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remover regra
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Panel>
  );
}

function RuleForm({
  rule,
  missing,
  onClose,
  onSaved,
}: {
  rule: Rule | null;
  missing: readonly string[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    category: rule?.category ?? missing[0] ?? "",
    destination: rule?.destination ?? "",
    points: rule?.points != null ? String(rule.points) : "",
    price: rule?.price_per_kg != null ? String(rule.price_per_kg) : "",
    active: rule?.active ?? true,
  });
  const [saving, setSaving] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const points = f.points.trim() === "" ? null : Number(f.points);
    const price = f.price.trim() === "" ? null : Number(f.price.replace(",", "."));
    if (!f.category) return void toast.error("Selecione a categoria.");
    if (!f.destination) return void toast.error("Defina o destino do material.");
    if (points == null || !Number.isInteger(points) || points < 0 || points > 100000)
      return void toast.error("EcoPoints deve ser um número inteiro entre 0 e 100.000.");
    if (price != null && (!Number.isFinite(price) || price < 0))
      return void toast.error("Preço por kg inválido.");
    setSaving(true);
    const payload = {
      destination: f.destination,
      points,
      price_per_kg: price,
      active: f.active,
      updated_at: new Date().toISOString(),
    };
    const { error } = rule
      ? await supabase.from("material_rules").update(payload).eq("category", rule.category)
      : await supabase.from("material_rules").insert({ category: f.category, ...payload });
    setSaving(false);
    if (error) return void toast.error(dbError(error));
    toast.success(rule ? "Regra atualizada." : "Regra cadastrada.");
    onSaved();
    onClose();
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {rule ? `Regra de ${categoryLabel(rule.category)}` : "Nova regra"}
          </DialogTitle>
          <DialogDescription>
            Destino e pontuação aplicados quando a IA classifica este material.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="r-cat">Categoria</Label>
            <Select
              value={f.category}
              onValueChange={(v) => setF((p) => ({ ...p, category: v }))}
              disabled={!!rule}
            >
              <SelectTrigger id="r-cat">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(rule ? [rule.category] : missing).map((c) => (
                  <SelectItem key={c} value={c}>
                    {categoryLabel(c)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="r-dest">Destino</Label>
            <Select
              value={f.destination}
              onValueChange={(v) => setF((p) => ({ ...p, destination: v }))}
            >
              <SelectTrigger id="r-dest">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {DESTINATIONS.map((d) => (
                  <SelectItem key={d} value={d}>
                    {DESTINATION_LABEL[d]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="r-points">EcoPoints por descarte</Label>
            <Input
              id="r-points"
              type="number"
              min={0}
              step={1}
              value={f.points}
              onChange={(e) => setF((p) => ({ ...p, points: e.target.value }))}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="r-price">Preço por kg (R$, opcional)</Label>
            <Input
              id="r-price"
              inputMode="decimal"
              value={f.price}
              onChange={(e) => setF((p) => ({ ...p, price: e.target.value }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <Switch
              checked={f.active}
              onCheckedChange={(v) => setF((p) => ({ ...p, active: v }))}
            />{" "}
            Regra ativa
          </label>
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

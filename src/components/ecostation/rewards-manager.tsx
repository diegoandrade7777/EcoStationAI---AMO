import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Gift, Loader2, Pencil, TicketCheck, XCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Panel, Empty } from "@/components/ecostation/kpi";
import { dbError } from "./queries";
import {
  MIN_REWARD_POINTS,
  REWARD_CATEGORIES,
  rewardSchema,
  type Reward,
} from "@/lib/rewards";
import { brl, num } from "@/lib/ecostation";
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
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function RewardsManager() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Reward | null>(null);
  const [voucherCode, setVoucherCode] = useState("");
  const [validating, setValidating] = useState(false);

  const rewards = useQuery({
    queryKey: ["rewards", "all"],
    queryFn: async (): Promise<Reward[]> => {
      const { data, error } = await supabase
        .from("rewards")
        .select("*")
        .order("cost_points", { ascending: true });
      if (error) throw error;
      return data ?? [];
    },
  });

  async function handleVoucher(action: "utilizar" | "cancelar") {
    const code = voucherCode.trim().toUpperCase();
    if (!code) return void toast.error("Informe o código do cupom.");
    setValidating(true);
    const { data, error } = await supabase.rpc("manage_redemption", {
      _code: code,
      _action: action,
    });
    setValidating(false);
    if (error) return void toast.error(dbError(error));
    toast.success(
      action === "utilizar"
        ? `Cupom ${data.code} validado como utilizado.`
        : `Cupom ${data.code} cancelado e pontos estornados.`,
    );
    setVoucherCode("");
    void qc.invalidateQueries({ queryKey: ["rewards"] });
    void qc.invalidateQueries({ queryKey: ["citizens"] });
    void qc.invalidateQueries({ queryKey: ["activity"] });
  }

  return (
    <div className="space-y-4">
      <Panel title="Validar ou cancelar cupom de resgate" icon={TicketCheck} tone="tech">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            value={voucherCode}
            onChange={(e) => setVoucherCode(e.target.value)}
            placeholder="Código do voucher (ex.: A1B2C3D4…)"
            className="font-mono uppercase sm:max-w-sm"
          />
          <div className="flex gap-2">
            <Button
              type="button"
              disabled={validating || !voucherCode.trim()}
              onClick={() => void handleVoucher("utilizar")}
            >
              <CheckCircle2 /> Validar uso
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={validating || !voucherCode.trim()}
              onClick={() => void handleVoucher("cancelar")}
            >
              <XCircle /> Cancelar e estornar
            </Button>
          </div>
        </div>
      </Panel>

      <Panel title="Catálogo de recompensas do Totem" icon={Gift} tone="lime">
        {rewards.isLoading ? (
          <Empty>
            <Loader2 className="mx-auto size-5 animate-spin" />
          </Empty>
        ) : rewards.isError ? (
          <Empty>Não foi possível carregar as recompensas.</Empty>
        ) : !rewards.data?.length ? (
          <Empty>Nenhuma recompensa cadastrada.</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Recompensa</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="text-right">Custo</TableHead>
                <TableHead className="text-right">Desconto</TableHead>
                <TableHead className="text-right">Estoque</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rewards.data.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-semibold text-forest">{r.title}</TableCell>
                  <TableCell>
                    {REWARD_CATEGORIES[r.category_id as keyof typeof REWARD_CATEGORIES] ??
                      r.category_id}
                  </TableCell>
                  <TableCell className="text-right font-bold tabular-nums">
                    {num(r.cost_points)} pts
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.discount_brl != null ? brl(r.discount_brl) : "—"}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{num(r.stock)}</TableCell>
                  <TableCell>
                    <Badge variant={r.active && r.authorized_operation ? "lime" : "outline"}>
                      {r.active && r.authorized_operation ? "Ativa no Totem" : "Inativa"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => setEditing(r)}>
                      <Pencil /> Configurar
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      {editing && (
        <RewardEditDialog
          reward={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            void qc.invalidateQueries({ queryKey: ["rewards"] });
            void qc.invalidateQueries({ queryKey: ["activity"] });
          }}
        />
      )}
    </div>
  );
}

function RewardEditDialog({
  reward,
  onClose,
  onSaved,
}: {
  reward: Reward;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(reward.title);
  const [costPoints, setCostPoints] = useState(String(reward.cost_points));
  const [stock, setStock] = useState(String(Math.max(10, reward.stock)));
  const [validityDays, setValidityDays] = useState(String(reward.validity_days ?? 30));
  const [conditions, setConditions] = useState(reward.conditions);
  const [active, setActive] = useState(reward.active);
  const [authorized, setAuthorized] = useState(reward.authorized_operation);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const parsed = rewardSchema.safeParse({
      category_id: reward.category_id,
      title,
      description: reward.description,
      conditions,
      cost_points: Number(costPoints),
      stock: Number(stock),
      discount_brl: reward.discount_brl,
      validity_days: validityDays ? Number(validityDays) : null,
      active,
      authorized_operation: authorized,
    });
    if (!parsed.success) {
      return void toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos.");
    }
    setSaving(true);
    const { error } = await supabase
      .from("rewards")
      .update(parsed.data)
      .eq("id", reward.id);
    setSaving(false);
    if (error) return void toast.error(dbError(error));
    toast.success("Recompensa atualizada.");
    onSaved();
    onClose();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Configurar recompensa</DialogTitle>
          <DialogDescription>
            Defina estoque, pontuação mínima ({MIN_REWARD_POINTS} pts) e autorização operacional para
            liberar no Totem.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => void save(e)} className="space-y-3 text-sm">
          <div>
            <label className="mb-1 block text-xs font-bold text-forest">Título</label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-forest">Custo (pts)</label>
              <Input
                type="number"
                min={MIN_REWARD_POINTS}
                value={costPoints}
                onChange={(e) => setCostPoints(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-forest">Estoque</label>
              <Input
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-forest">Validade (dias)</label>
              <Input
                type="number"
                min={1}
                max={3650}
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-bold text-forest">Condições de uso</label>
            <Input
              value={conditions}
              onChange={(e) => setConditions(e.target.value)}
              placeholder="Ex.: Operação autorizada no simpósio."
              required
            />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-2.5">
            <span className="text-xs font-bold text-forest">Operação autorizada</span>
            <Switch checked={authorized} onCheckedChange={setAuthorized} />
          </div>
          <div className="flex items-center justify-between rounded-lg border p-2.5">
            <span className="text-xs font-bold text-forest">Ativa para resgate no Totem</span>
            <Switch checked={active} onCheckedChange={setActive} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : "Salvar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

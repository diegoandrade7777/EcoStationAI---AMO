import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  Camera,
  CameraOff,
  ScanLine,
  PlayCircle,
  UserCheck,
  CheckCircle2,
  XCircle,
  Loader2,
  Cpu,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Panel } from "@/components/ecostation/kpi";
import { DemoGuide } from "@/components/ecostation/demo-guide";
import { useTotemStation } from "@/hooks/use-station";
import { classifyWaste, getAiStatus, type Classification } from "@/lib/ai.functions";
import {
  CATEGORY_LABEL,
  DESTINATION_LABEL,
  maskRa,
  pageHead,
  type Destination,
} from "@/lib/ecostation";

export const Route = createFileRoute("/_authenticated/totem")({
  head: () =>
    pageHead("Totem", "Identificação, triagem óptica e registro de descartes na estação."),
  component: Totem,
});

type Citizen = { id: string; ra: string; name: string; status: string; points: number };

function Totem() {
  const qc = useQueryClient();
  const [stationId, setStationId] = useTotemStation();
  const [ra, setRa] = useState("");
  const [citizen, setCitizen] = useState<Citizen | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [newName, setNewName] = useState("");
  const [result, setResult] = useState<Extract<Classification, { ok: true }> | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [demo, setDemo] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);

  const aiStatusFn = useServerFn(getAiStatus);
  const classifyFn = useServerFn(classifyWaste);
  const ai = useQuery({
    queryKey: ["ai-status"],
    queryFn: () => aiStatusFn(),
    refetchInterval: 60000,
  });
  const stations = useQuery({
    queryKey: ["stations-min"],
    queryFn: async () =>
      (await supabase.from("stations").select("id,name").order("name")).data ?? [],
  });
  const rules = useQuery({
    queryKey: ["rules"],
    queryFn: async () => (await supabase.from("material_rules").select("*")).data ?? [],
  });
  const rule = result ? rules.data?.find((r) => r.category === result.category) : undefined;
  const ruleReady = !!rule && rule.destination != null && rule.points != null;

  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream]);

  async function startCamera() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 } });
      setStream(s);
    } catch {
      toast.error("Não foi possível acessar a câmera. Verifique a permissão do navegador.");
    }
  }

  async function identify(e: React.FormEvent) {
    e.preventDefault();
    setNotFound(false);
    const { data } = await supabase
      .from("citizen_balances")
      .select("id,ra,name,status,points")
      .eq("ra", ra.trim())
      .maybeSingle();
    if (!data) {
      setCitizen(null);
      setNotFound(true);
      return;
    }
    setCitizen(data as Citizen);
  }
  async function register() {
    const { data, error } = await supabase
      .from("citizens")
      .insert({ ra: ra.trim(), name: newName.trim() })
      .select("id,ra,name,status")
      .single();
    if (error) return void toast.error(error.message);
    setCitizen({ ...data, points: 0 });
    setNotFound(false);
    toast.success("Cidadão cadastrado.");
  }

  function grab(): string | null {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = 640;
    c.height = Math.round((640 * v.videoHeight) / v.videoWidth);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.8);
  }
  async function scan() {
    setScanError(null);
    setResult(null);
    setScanning(true);
    try {
      const imgs: string[] = [];
      for (let i = 0; i < 4; i++) {
        const f = grab();
        if (!f) throw new Error("Câmera sem imagem.");
        imgs.push(f);
        await new Promise((r) => setTimeout(r, 350));
      }
      setShots(imgs);
      const res = await classifyFn({ data: { images: imgs } });
      if (res.ok) setResult(res);
      else setScanError(res.reason);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Falha na captura.");
    } finally {
      setScanning(false);
    }
  }
  async function confirm() {
    if (!citizen || !result) return;
    setSaving(true);
    const { data, error } = await supabase.rpc("confirm_discard", {
      _citizen_id: citizen.id,
      _station_id: stationId as string,
      _category: result.category,
      _material: result.material,
      _confidence: result.confidence,
    });
    setSaving(false);
    if (error) return void toast.error(error.message);
    toast.success(`Descarte registrado · +${data.points} EcoPoints`);
    setCitizen({ ...citizen, points: citizen.points + data.points });
    setResult(null);
    setShots([]);
    qc.invalidateQueries();
  }
  function cancel() {
    setResult(null);
    setShots([]);
    setScanError(null);
  }

  const aiLabel = ai.isLoading
    ? "Verificando IA…"
    : !ai.data?.configured
      ? "IA não configurada"
      : ai.data.online
        ? "IA conectada"
        : "IA indisponível";
  const canScan =
    !!stream && !!citizen && citizen.status === "ativo" && !!ai.data?.online && !scanning;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold">Totem · descarte orientado</h1>
          <p className="text-sm text-muted-foreground">
            Identifique o cidadão, escaneie o resíduo e confirme o descarte.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">Estação deste totem</span>
          <Select value={stationId ?? ""} onValueChange={(v) => setStationId(v || null)}>
            <SelectTrigger className="h-9 w-52 bg-card">
              <SelectValue
                placeholder={stations.data?.length ? "Selecionar" : "Nenhuma cadastrada"}
              />
            </SelectTrigger>
            <SelectContent>
              {stations.data?.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)]">
        <Panel title="1 · Identificação">
          <form onSubmit={identify} className="space-y-2">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="ra">
              ID ou RA
            </label>
            <div className="flex gap-2">
              <Input
                id="ra"
                value={ra}
                onChange={(e) => setRa(e.target.value)}
                placeholder="Ex.: 2024001"
                required
              />
              <Button type="submit">
                <UserCheck /> Identificar
              </Button>
            </div>
          </form>
          {notFound && (
            <div className="mt-3 space-y-2 rounded-lg border border-dashed p-3">
              <p className="text-xs text-muted-foreground">
                RA não cadastrado. Cadastre o cidadão:
              </p>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome completo"
              />
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                disabled={newName.trim().length < 2}
                onClick={register}
              >
                Cadastrar cidadão
              </Button>
            </div>
          )}
          {citizen && (
            <div className="mt-3 rounded-lg bg-accent p-3">
              <div className="text-sm font-bold">{citizen.name}</div>
              <div className="text-xs text-muted-foreground">RA {maskRa(citizen.ra)}</div>
              <div className="mt-2 flex items-center justify-between">
                <Badge variant={citizen.status === "ativo" ? "default" : "destructive"}>
                  {citizen.status}
                </Badge>
                <span className="text-sm font-extrabold text-forest">
                  {citizen.points} EcoPoints
                </span>
              </div>
            </div>
          )}
          <p className="mt-3 text-[11px] text-muted-foreground">
            Biometria facial não está habilitada: exige integração real, consentimento e proteção de
            dados.
          </p>
        </Panel>

        <Panel
          title="2 · Triagem óptica"
          action={
            <span className="flex items-center gap-1 text-xs font-semibold">
              <Cpu
                className={`size-3.5 ${ai.data?.online ? "text-primary" : "text-muted-foreground"}`}
              />
              {aiLabel}
            </span>
          }
        >
          <div className="relative aspect-video overflow-hidden rounded-lg bg-camera text-camera-foreground">
            {stream ? (
              <video ref={videoRef} autoPlay playsInline muted className="size-full object-cover" />
            ) : (
              <div className="grid size-full place-items-center text-center text-sm">
                <div>
                  <CameraOff className="mx-auto mb-2 size-8 opacity-70" />
                  Câmera desligada
                  <br />
                  <Button size="sm" variant="secondary" className="mt-3" onClick={startCamera}>
                    <Camera /> Ativar câmera
                  </Button>
                </div>
              </div>
            )}
            {scanning && (
              <div className="absolute inset-0 grid place-items-center bg-camera/60">
                <Loader2 className="size-8 animate-spin" />
              </div>
            )}
          </div>
          {shots.length > 0 && (
            <div className="mt-2 grid grid-cols-4 gap-2">
              {shots.map((s, i) => (
                <img
                  key={i}
                  src={s}
                  alt={`Captura ${i + 1}`}
                  className="aspect-video rounded object-cover"
                />
              ))}
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={scan} disabled={!canScan}>
              <ScanLine /> Escanear resíduo
            </Button>
            <Button variant="outline" onClick={() => setDemo(true)}>
              <PlayCircle /> Demonstração guiada
            </Button>
          </div>
          {!citizen && (
            <p className="mt-2 text-xs text-muted-foreground">
              Identifique o cidadão antes de escanear.
            </p>
          )}
          {citizen && !ai.data?.online && (
            <p className="mt-2 text-xs text-muted-foreground">
              O escaneamento fica disponível quando o serviço de IA (YOLOv8) estiver conectado.
            </p>
          )}
          {scanError && <p className="mt-2 text-sm text-destructive">{scanError}</p>}
        </Panel>

        <Panel title="3 · Resultado e EcoPoints">
          {!result ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Aguardando classificação do resíduo.
            </p>
          ) : (
            <div className="space-y-3 text-sm">
              <Row k="Material" v={result.material} />
              <Row k="Categoria" v={CATEGORY_LABEL[result.category]} />
              <Row k="Confiança do modelo" v={`${(result.confidence * 100).toFixed(1)}%`} />
              <Row
                k="Destino recomendado"
                v={
                  ruleReady
                    ? DESTINATION_LABEL[rule!.destination as Destination]
                    : "Regra não configurada"
                }
              />
              <Row
                k="Pontuação"
                v={ruleReady ? `${rule!.destination === "bloqueado" ? 0 : rule!.points} pts` : "—"}
              />
              <Row
                k="Status"
                v={
                  ruleReady
                    ? rule!.destination === "bloqueado"
                      ? "Bloqueado"
                      : "Aguardando confirmação"
                    : "Não pode ser registrado"
                }
              />
              <div className="flex gap-2 pt-1">
                <Button className="flex-1" disabled={!ruleReady || saving} onClick={confirm}>
                  <CheckCircle2 /> Confirmar descarte
                </Button>
                <Button variant="outline" onClick={cancel}>
                  <XCircle /> Cancelar
                </Button>
              </div>
            </div>
          )}
        </Panel>
      </div>
      <DemoGuide open={demo} onOpenChange={setDemo} />
    </div>
  );
}
function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b pb-2 last:border-0">
      <span className="text-muted-foreground">{k}</span>
      <span className="text-right font-semibold">{v}</span>
    </div>
  );
}

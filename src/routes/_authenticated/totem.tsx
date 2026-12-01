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
  ScanSearch,
  Award,
  MapPin,
  Leaf,
  ImageUp,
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
import { PageHeader } from "@/components/ecostation/page-header";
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

function fileToResizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo de imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo selecionado não é uma imagem válida."));
      img.onload = () => {
        const maxSide = 800;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Falha ao processar imagem no navegador."));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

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
  const fileInputRef = useRef<HTMLInputElement>(null);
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
      toast.error("Não foi possível acessar a câmera. Você também pode enviar uma foto.");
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
  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanError(null);
    setResult(null);
    setScanning(true);
    try {
      const dataUrl = await fileToResizedDataUrl(file);
      setShots([dataUrl]);
      const res = await classifyFn({ data: { images: [dataUrl] } });
      if (res.ok) setResult(res);
      else setScanError(res.reason);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Falha ao analisar a foto.");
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
        ? ai.data.provider === "external-yolo"
          ? "YOLOv8 conectado"
          : ai.data.provider === "gemini-vision"
            ? "Gemini Visão conectado"
            : "IA Visão conectada"
        : "IA indisponível";
  const canClassify = !!citizen && citizen.status === "ativo" && !!ai.data?.online && !scanning;
  const canScanCamera = !!stream && canClassify;

  return (
    <div className="page-enter space-y-5">
      <PageHeader
        eyebrow="Operação da estação"
        title="Totem de reciclagem"
        description="Identifique, escaneie e confirme cada descarte em um fluxo guiado."
        icon={ScanLine}
        tone="totem"
        action={
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-xl border bg-card p-2.5 shadow-xs sm:flex sm:items-center">
            <div className="min-w-0">
              <label className="mb-1 block text-[10px] font-extrabold tracking-wide text-muted-foreground uppercase">
                Estação deste totem
              </label>
              <Select value={stationId ?? ""} onValueChange={(v) => setStationId(v || null)}>
                <SelectTrigger className="h-9 w-full min-w-0 bg-card sm:w-52">
                  <SelectValue
                    placeholder={
                      stations.data?.length ? "Selecionar estação" : "Nenhuma cadastrada"
                    }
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
            <Badge variant={ai.data?.online ? "tech" : "outline"} className="mb-2 gap-1.5">
              <Cpu className="size-3.5" /> {aiLabel}
            </Badge>
          </div>
        }
      />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(240px,0.85fr)_minmax(400px,1.65fr)_minmax(270px,1fr)]">
        <Panel title="1 · Identificação" icon={UserCheck} tone="green">
          <form onSubmit={identify} className="space-y-2.5">
            <label className="text-xs font-bold text-forest" htmlFor="ra">
              ID ou RA do cidadão
            </label>
            <Input
              id="ra"
              value={ra}
              onChange={(e) => setRa(e.target.value)}
              placeholder="Ex.: 2024001"
              className="font-mono tracking-wide"
              required
            />
            <Button type="submit" className="w-full">
              <UserCheck /> Identificar cidadão
            </Button>
          </form>
          {notFound && (
            <div className="mt-4 space-y-2.5 rounded-xl border border-dashed border-primary/30 bg-secondary/45 p-3">
              <p className="text-xs font-semibold text-secondary-foreground">
                RA não cadastrado. Informe o nome para cadastrar:
              </p>
              <Input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nome completo"
                aria-label="Nome completo do cidadão"
              />
              <Button
                size="sm"
                variant="secondary"
                className="w-full border border-primary/15"
                disabled={newName.trim().length < 2}
                onClick={register}
              >
                Cadastrar cidadão
              </Button>
            </div>
          )}
          {citizen && (
            <div className="mt-4 overflow-hidden rounded-xl border border-primary/15 bg-secondary/60">
              <div className="flex items-center gap-3 p-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground uppercase">
                  {citizen.name.charAt(0)}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-extrabold text-forest">{citizen.name}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    RA {maskRa(citizen.ra)}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 border-t border-primary/10 bg-card/55 px-3.5 py-3">
                <Badge variant={citizen.status === "ativo" ? "default" : "destructive"}>
                  {citizen.status}
                </Badge>
                <span className="text-right text-sm font-extrabold text-primary tabular-nums">
                  {citizen.points} <span className="text-[10px] text-forest">EcoPoints</span>
                </span>
              </div>
            </div>
          )}
          <div className="mt-4 flex gap-2 rounded-lg bg-muted/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <UserCheck className="mt-0.5 size-3.5 shrink-0" />
            Biometria facial não está habilitada: exige integração real, consentimento e proteção de
            dados.
          </div>
        </Panel>

        <Panel
          title="2 · Triagem óptica"
          icon={Camera}
          tone="tech"
          action={
            <Badge variant="outline" className="gap-1.5 border-tech/20 text-tech">
              <span
                className={`size-1.5 rounded-full ${ai.data?.online ? "bg-tech" : "bg-muted-foreground"}`}
              />
              {aiLabel}
            </Badge>
          }
        >
          <div className="relative aspect-video overflow-hidden rounded-xl border border-camera/20 bg-camera text-camera-foreground shadow-inner">
            {stream ? (
              <video ref={videoRef} autoPlay playsInline muted className="size-full object-cover" />
            ) : shots.length === 1 ? (
              <img
                src={shots[0]}
                alt="Imagem enviada para análise"
                className="size-full object-contain"
              />
            ) : (
              <div className="grid size-full place-items-center p-6 text-center text-sm">
                <div>
                  <span className="mx-auto mb-4 grid size-16 place-items-center rounded-2xl border border-camera-foreground/15 bg-camera-foreground/5">
                    <CameraOff className="size-7 opacity-75" />
                  </span>
                  <div className="font-bold">Câmera desligada</div>
                  <p className="mt-1 text-xs text-camera-foreground/60">
                    Ative a câmera ou envie uma foto do resíduo.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <Button size="sm" variant="hero" onClick={startCamera}>
                      <Camera /> Ativar câmera
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={!canClassify}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImageUp /> Enviar foto
                    </Button>
                  </div>
                </div>
              </div>
            )}
            {stream && !scanning && (
              <>
                <span className="pointer-events-none absolute top-4 left-4 size-7 border-t-2 border-l-2 border-lime/80" />
                <span className="pointer-events-none absolute top-4 right-4 size-7 border-t-2 border-r-2 border-lime/80" />
                <span className="pointer-events-none absolute bottom-4 left-4 size-7 border-b-2 border-l-2 border-lime/80" />
                <span className="pointer-events-none absolute right-4 bottom-4 size-7 border-r-2 border-b-2 border-lime/80" />
              </>
            )}
            {scanning && (
              <div className="absolute inset-0 grid place-items-center overflow-hidden bg-camera/65 backdrop-blur-[2px]">
                <span className="scan-beam absolute h-0.5 w-4/5 bg-lime shadow-[0_0_18px_var(--lime)]" />
                <div className="flex flex-col items-center gap-3 font-bold">
                  <Loader2 className="size-8 animate-spin text-lime" />
                  Analisando resíduo com IA…
                </div>
              </div>
            )}
          </div>
          {shots.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2">
              {shots.map((s, i) => (
                <div key={i} className="relative overflow-hidden rounded-lg border bg-camera">
                  <img src={s} alt={`Captura ${i + 1}`} className="aspect-video object-cover" />
                  <span className="absolute right-1 bottom-1 grid size-4 place-items-center rounded bg-camera/80 text-[9px] font-bold text-camera-foreground">
                    {i + 1}
                  </span>
                </div>
              ))}
            </div>
          )}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileUpload}
          />
          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="hero" onClick={scan} disabled={!canScanCamera}>
              <ScanLine /> {scanning ? "Escaneando…" : "Escanear resíduo"}
            </Button>
            <Button
              variant="secondary"
              disabled={!canClassify}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageUp /> Enviar foto
            </Button>
            <Button variant="outline" onClick={() => setDemo(true)}>
              <PlayCircle /> Demonstração guiada
            </Button>
          </div>
          {!citizen && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-warning" />
              Identifique o cidadão antes de escanear ou enviar uma foto.
            </p>
          )}
          {citizen && !ai.data?.online && (
            <p className="mt-3 rounded-lg bg-tech-soft p-2.5 text-xs leading-relaxed text-tech">
              O escaneamento fica disponível quando o serviço de IA (Gemini Visão ou YOLOv8)
              estiver conectado.
            </p>
          )}
          {scanError && (
            <p className="mt-3 rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">
              {scanError}
            </p>
          )}
        </Panel>

        <Panel title="3 · Resultado e EcoPoints" icon={Award} tone="lime">
          {!result ? (
            <div className="grid min-h-64 place-items-center rounded-xl border border-dashed bg-muted/30 p-6 text-center">
              <div>
                <span className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl bg-lime/15 text-forest">
                  <ScanSearch className="size-7" />
                </span>
                <div className="text-sm font-extrabold text-forest">Aguardando classificação</div>
                <p className="mx-auto mt-1 max-w-48 text-xs leading-relaxed text-muted-foreground">
                  O material, o destino e os pontos aparecerão após a análise.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="rounded-xl bg-forest p-4 text-primary-foreground">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold tracking-widest text-primary-foreground/60 uppercase">
                      Material identificado
                    </div>
                    <div className="mt-1 truncate text-lg font-extrabold">{result.material}</div>
                    <Badge variant="lime" className="mt-2">
                      {CATEGORY_LABEL[result.category]}
                    </Badge>
                  </div>
                  <Leaf className="size-6 shrink-0 text-lime" />
                </div>
                <div className="mt-4 border-t border-primary-foreground/15 pt-3">
                  <div className="text-[10px] font-bold tracking-widest text-primary-foreground/60 uppercase">
                    Pontuação configurada
                  </div>
                  <div className="mt-0.5 text-2xl font-extrabold text-lime">
                    {ruleReady
                      ? `${rule!.destination === "bloqueado" ? 0 : rule!.points} pts`
                      : "—"}
                  </div>
                </div>
              </div>
              <div className="space-y-0.5">
                <Row
                  icon={Cpu}
                  k="Confiança do modelo"
                  v={`${(result.confidence * 100).toFixed(1)}%`}
                />
                <Row
                  icon={MapPin}
                  k="Destino recomendado"
                  v={
                    ruleReady
                      ? DESTINATION_LABEL[rule!.destination as Destination]
                      : "Regra não configurada"
                  }
                />
                <Row
                  icon={CheckCircle2}
                  k="Status"
                  v={
                    ruleReady
                      ? rule!.destination === "bloqueado"
                        ? "Bloqueado"
                        : "Aguardando confirmação"
                      : "Não pode ser registrado"
                  }
                />
              </div>
              <div className="grid gap-2 pt-1">
                <Button className="w-full" disabled={!ruleReady || saving} onClick={confirm}>
                  <CheckCircle2 /> {saving ? "Registrando…" : "Confirmar descarte"}
                </Button>
                <Button variant="outline" className="w-full" onClick={cancel}>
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
function Row({ k, v, icon: Icon }: { k: string; v: string; icon: typeof Cpu }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b py-2.5 last:border-0">
      <span className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className="size-3.5 shrink-0" /> {k}
      </span>
      <span className="text-right text-xs font-bold text-forest">{v}</span>
    </div>
  );
}

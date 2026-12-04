import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useRouteContext } from "@tanstack/react-router";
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
  Radar,
  Gift,
  Ticket,
  Copy,
  Check,
  FlaskConical,
  LogOut,
  SwitchCamera,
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
  confirmTotemDiscard,
  getCitizenRedemptions,
  getMyCitizenProfile,
  getTotemBootstrap,
  redeemTotemReward,
} from "@/lib/totem.functions";
import {
  CATEGORY_LABEL,
  DEFAULT_DESTINATION_BY_CATEGORY,
  DESTINATION_LABEL,
  brl,
  dateOnly,
  maskRa,
  pageHead,
  type Destination,
} from "@/lib/ecostation";
import {
  REWARD_CATEGORIES,
  STATUS_LABEL,
  canRedeem,
  redemptionStatus,
  type Redemption,
  type Reward,
} from "@/lib/rewards";
import { playSound } from "@/lib/sound";

export const Route = createFileRoute("/_authenticated/totem")({
  head: () =>
    pageHead("Totem", "Identificação, triagem óptica e registro de descartes na estação."),
  component: Totem,
});

type Citizen = { id: string; ra: string; name: string; status: string; points: number };
type ScanOutcome = Extract<Classification, { ok: true }> & { simulated?: boolean };

const QUICK_TEAM = [
  { ra: "12526149232", name: "Diego Andrade" },
  { ra: "12526147772", name: "Yago Cavden" },
] as const;

const OFFLINE_SCENARIOS = [
  {
    id: "clean",
    label: "Garrafa PET limpa",
    category: "plastico" as const,
    material: "Garrafa PET (Plástico)",
    confidence: 0.96,
    fallbackDest: "seco" as Destination,
    fallbackPoints: 10,
  },
  {
    id: "dirty",
    label: "Pote com resíduo",
    category: "reciclavel_sujo" as const,
    material: "Pote com resíduo (Plástico)",
    confidence: 0.91,
    fallbackDest: "lava_seca" as Destination,
    fallbackPoints: 8,
  },
  {
    id: "bag",
    label: "Saco fechado",
    category: "outros" as const,
    material: "Saco de lixo fechado",
    confidence: 0.98,
    fallbackDest: "nao_reciclavel" as Destination,
    fallbackPoints: 0,
  },
] as const;

function fileToResizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler o arquivo de imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo selecionado não é uma imagem válida."));
      img.onload = () => {
        const maxSide = 448;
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
        resolve(canvas.toDataURL("image/jpeg", 0.75));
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
  const [result, setResult] = useState<ScanOutcome | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [demo, setDemo] = useState(false);
  const [offlineTray, setOfflineTray] = useState(false);
  const [shots, setShots] = useState<string[]>([]);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [latestVoucher, setLatestVoucher] = useState<Redemption | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  // Sensor de presença automático na câmera
  const [presenceActive, setPresenceActive] = useState(false);
  const [presenceDetected, setPresenceDetected] = useState(false);
  const motionCanvasRef = useRef<HTMLCanvasElement>(null);
  const lastFrameRef = useRef<Uint8ClampedArray | null>(null);
  const scanCooldownRef = useRef(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");

  const { roles } = useRouteContext({ from: "/_authenticated" });
  const isStaff = roles.length > 0;
  const aiStatusFn = useServerFn(getAiStatus);
  const classifyFn = useServerFn(classifyWaste);
  const bootstrapFn = useServerFn(getTotemBootstrap);
  const myProfileFn = useServerFn(getMyCitizenProfile);
  const redemptionsFn = useServerFn(getCitizenRedemptions);
  const confirmDiscardFn = useServerFn(confirmTotemDiscard);
  const redeemRewardFn = useServerFn(redeemTotemReward);

  const ai = useQuery({
    queryKey: ["ai-status"],
    queryFn: () => aiStatusFn(),
    refetchInterval: 60000,
  });
  const bootstrap = useQuery({
    queryKey: ["totem-bootstrap"],
    queryFn: () => bootstrapFn(),
    staleTime: 30000,
  });
  const stations = { data: bootstrap.data?.stations ?? [] };
  const rules = { data: bootstrap.data?.rules ?? [] };
  const rewards = { data: (bootstrap.data?.rewards ?? []) as Reward[] };

  const myProfile = useQuery({
    queryKey: ["my-citizen-profile"],
    queryFn: () => myProfileFn(),
  });

  useEffect(() => {
    if (myProfile.data?.citizen && !citizen) {
      setCitizen(myProfile.data.citizen);
      setRa(myProfile.data.citizen.ra);
    }
  }, [myProfile.data, citizen]);

  const redemptions = useQuery({
    queryKey: ["citizen-redemptions", citizen?.id],
    enabled: !!citizen?.id,
    queryFn: async (): Promise<Redemption[]> => {
      return (await redemptionsFn({ data: { citizenId: citizen!.id } })) as Redemption[];
    },
  });

  const rule = result ? rules.data?.find((r) => r.category === result.category) : undefined;
  const ruleReady = !!rule && rule.destination != null && rule.points != null;

  const playOutcomeSound = useCallback(
    (category: ScanOutcome["category"], resolvedDest?: string | null) => {
    const dest = resolvedDest ?? DEFAULT_DESTINATION_BY_CATEGORY[category] ?? "seco";
      if (dest === "nao_reciclavel" || dest === "bloqueado") playSound("alert");
      else if (dest === "lava_seca") playSound("lavaseca");
      else playSound("success");
    },
    [],
  );

  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);
  useEffect(() => {
    if (videoRef.current && stream) videoRef.current.srcObject = stream;
  }, [stream]);

 async function startCamera(mode: "environment" | "user" = facingMode) {
    try {
      stream?.getTracks().forEach((tr) => tr.stop());
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: mode },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
        audio: false,
      });
      try {
        const track = s.getVideoTracks()[0];
        const caps = track?.getCapabilities?.() as { zoom?: { min?: number } } | undefined;
        if (track && caps?.zoom?.min != null) {
          await track.applyConstraints({ advanced: [{ zoom: caps.zoom.min } as unknown as MediaTrackConstraintSet] });
        }
      } catch {
        // Ignora se o navegador não expor controle de zoom
      }
      setStream(s);
    } catch {
      playSound("alert");
      toast.error("Não foi possível acessar a câmera. Você também pode enviar uma foto.");
    }
  }

  async function flipCamera() {
    const nextMode = facingMode === "environment" ? "user" : "environment";
    setFacingMode(nextMode);
    await startCamera(nextMode);
  }

  function appendDigit(digit: string) {
    playSound("click");
    setRa((prev) => (prev.length < 15 ? prev + digit : prev));
  }

  function clearDigits() {
    playSound("click");
    setRa("");
    setNotFound(false);
  }

  async function lookupCitizen(targetRa: string, autoCreateName?: string) {
    const cleanRa = targetRa.trim();
    if (!cleanRa) return;
    setNotFound(false);
    setLatestVoucher(null);

    const { data } = await supabase
      .from("citizen_balances")
      .select("id,ra,name,status,points")
      .eq("ra", cleanRa)
      .maybeSingle();

    if (data) {
      playSound("success");
      setCitizen(data as Citizen);
      return;
    }

    if (autoCreateName) {
      const { data: created, error } = await supabase
        .from("citizens")
        .insert({ ra: cleanRa, name: autoCreateName })
        .select("id,ra,name,status")
        .single();
      if (!error && created) {
        playSound("success");
        setCitizen({ ...created, points: 0 });
        void qc.invalidateQueries({ queryKey: ["citizens"] });
        toast.success(`${autoCreateName} cadastrado e identificado.`);
        return;
      }
      setNewName(autoCreateName);
    }

    playSound("alert");
    setCitizen(null);
    setNotFound(true);
  }

  async function identify(e?: React.FormEvent) {
    e?.preventDefault();
    await lookupCitizen(ra);
  }

  async function quickLogin(targetRa: string, name: string) {
    playSound("click");
    setRa(targetRa);
    await lookupCitizen(targetRa, name);
  }

  function switchCitizen() {
    playSound("click");
    setCitizen(null);
    setRa("");
    setNewName("");
    setNotFound(false);
    setResult(null);
    setShots([]);
    setScanError(null);
    setLatestVoucher(null);
  }

  async function register() {
    const { data, error } = await supabase
      .from("citizens")
      .insert({ ra: ra.trim(), name: newName.trim() })
      .select("id,ra,name,status")
      .single();
    if (error) {
      playSound("alert");
      return void toast.error(error.message);
    }
    playSound("success");
    setCitizen({ ...data, points: 0 });
    setNotFound(false);
    void qc.invalidateQueries({ queryKey: ["citizens"] });
    toast.success("Cidadão cadastrado.");
  }

  function grab(): string | null {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return null;
    const c = document.createElement("canvas");
    c.width = 448;
    c.height = Math.round((448 * v.videoHeight) / v.videoWidth);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.68);
  }

  const scan = useCallback(async () => {
    setScanError(null);
    setResult(null);
    setScanning(true);
    try {
      const frame = grab();
      if (!frame) throw new Error("Câmera sem imagem.");
      setShots([frame]);
      const res = await classifyFn({ data: { images: [frame] } });
      if (res.ok) {
        setResult(res);
        const matchedRule = rules.data?.find((r) => r.category === res.category);
        playOutcomeSound(res.category, matchedRule?.destination);
      } else {
        setScanError(res.reason);
        playSound("alert");
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Falha na captura.");
      playSound("alert");
    } finally {
      setScanning(false);
    }
  }, [classifyFn, playOutcomeSound, rules.data]);

  const aiLabel = ai.isLoading
    ? "Verificando IA…"
    : !ai.data?.configured
      ? "IA não configurada"
      : ai.data.online
        ? "IA conectada"
        : "IA indisponível";
  const canClassify = !!citizen && citizen.status === "ativo" && !!ai.data?.online && !scanning;
  const canScanCamera = !!stream && canClassify;

  // Loop do sensor de presença (detecção de movimento 64x48)
  useEffect(() => {
    if (!presenceActive || !stream) {
      lastFrameRef.current = null;
      setPresenceDetected(false);
      return;
    }

    let triggerTimer: ReturnType<typeof setTimeout> | null = null;
    let cooldownTimer: ReturnType<typeof setTimeout> | null = null;

    const interval = setInterval(() => {
      const video = videoRef.current;
      const canvas = motionCanvasRef.current;
      if (!video || !canvas || scanCooldownRef.current || scanning || video.readyState < 2) return;

      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, 64, 48);
      const frame = ctx.getImageData(0, 0, 64, 48).data;

      if (lastFrameRef.current) {
        let diff = 0;
        for (let i = 0; i < frame.length; i += 16) {
          diff += Math.abs((frame[i] ?? 0) - (lastFrameRef.current[i] ?? 0));
        }

        if (diff > 3200) {
          if (!canScanCamera) {
            toast.info("Movimento detectado na câmera. Identifique um cidadão ativo para escanear.");
            scanCooldownRef.current = true;
            cooldownTimer = setTimeout(() => {
              scanCooldownRef.current = false;
            }, 4000);
            return;
          }

          scanCooldownRef.current = true;
          setPresenceDetected(true);
          triggerTimer = setTimeout(() => {
            setPresenceDetected(false);
            void scan();
            cooldownTimer = setTimeout(() => {
              scanCooldownRef.current = false;
            }, 4500);
          }, 1000);
        }
      }

      lastFrameRef.current = new Uint8ClampedArray(frame);
    }, 600);

    return () => {
      clearInterval(interval);
      if (triggerTimer) clearTimeout(triggerTimer);
      if (cooldownTimer) clearTimeout(cooldownTimer);
    };
  }, [presenceActive, stream, scanning, canScanCamera, scan]);

  async function togglePresenceSensor() {
    playSound("click");
    const next = !presenceActive;
    setPresenceActive(next);
    if (next && !stream) {
      await startCamera();
    }
  }

  function runOfflineSimulation(scenario: (typeof OFFLINE_SCENARIOS)[number]) {
    setScanError(null);
    setShots([]);
    const matchedRule = rules.data?.find((r) => r.category === scenario.category);
    setResult({
      ok: true,
      category: scenario.category,
      material: scenario.material,
      confidence: scenario.confidence,
      simulated: true,
    });
    playOutcomeSound(scenario.category, matchedRule?.destination ?? scenario.fallbackDest);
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
      if (res.ok) {
        setResult(res);
        const matchedRule = rules.data?.find((r) => r.category === res.category);
        playOutcomeSound(res.category, matchedRule?.destination);
      } else {
        setScanError(res.reason);
        playSound("alert");
      }
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Falha ao analisar a foto.");
      playSound("alert");
    } finally {
      setScanning(false);
    }
  }

  async function confirm() {
    if (!citizen || !result || result.simulated) return;
     setSaving(true);
    try {
      const data = await confirmDiscardFn({
        data: {
          citizenId: citizen.id,
          stationId: stationId as string,
          category: result.category,
          material: result.material,
          confidence: result.confidence,
        },
      });
      playSound("success");
      toast.success(`Descarte registrado · +${data.points} EcoPoints`);
      setCitizen({ ...citizen, points: citizen.points + data.points });
      setResult(null);
      setShots([]);
      qc.invalidateQueries();
    } catch (err) {
      playSound("alert");
      toast.error(err instanceof Error ? err.message : "Erro ao registrar descarte.");
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    playSound("click");
    setResult(null);
    setShots([]);
    setScanError(null);
  }

  async function handleRedeem(reward: Reward) {
    if (!citizen || citizen.status !== "ativo") return;
    if (!canRedeem(reward, citizen.points)) {
      playSound("alert");
      return void toast.error("Saldo insuficiente ou recompensa indisponível.");
    }
     setRedeemingId(reward.id);
    try {
      const data = await redeemRewardFn({
        data: {
          citizenId: citizen.id,
          rewardId: reward.id,
          requestId: crypto.randomUUID(),
          ...(stationId ? { stationId } : {}),
        },
      });
      playSound("success");
      setCitizen({ ...citizen, points: Math.max(0, citizen.points - data.points) });
      setLatestVoucher(data);
      toast.success(`Benefício resgatado! Voucher ${data.code}`);
      void qc.invalidateQueries({ queryKey: ["totem-bootstrap"] });
      void qc.invalidateQueries({ queryKey: ["citizen-redemptions", citizen.id] });
      void qc.invalidateQueries({ queryKey: ["my-citizen-profile"] });
      void qc.invalidateQueries({ queryKey: ["citizens"] });
    } catch (err) {
      playSound("alert");
      toast.error(err instanceof Error ? err.message : "Erro ao resgatar recompensa.");
    } finally {
      setRedeemingId(null);
    }
  }

  async function copyVoucher(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      playSound("click");
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      toast.info(`Código do voucher: ${code}`);
    }
  }

  const activeRewards = rewards.data ?? [];
  const offlineScenario = result?.simulated
    ? OFFLINE_SCENARIOS.find((s) => s.material === result.material)
    : undefined;
  const resolvedDestination: Destination | null = ruleReady
    ? result?.category === "outros" && rule!.destination === "bloqueado"
      ? "nao_reciclavel"
      : (rule!.destination as Destination)
    : (offlineScenario?.fallbackDest ?? null);
  const resolvedPoints: number | null = ruleReady
    ? resolvedDestination === "nao_reciclavel"
      ? 0
      : rule!.points
    : (offlineScenario?.fallbackPoints ?? null);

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

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(270px,0.9fr)_minmax(400px,1.6fr)_minmax(270px,1fr)]">
        {/* COLUNA 1: IDENTIFICAÇÃO, TECLADO TOUCH E BENEFÍCIOS */}
        <Panel
          title="1 · Identificação"
          icon={UserCheck}
          tone="green"
          action={
            citizen && isStaff ? (
              <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={switchCitizen}>
                <LogOut className="size-3.5" /> Trocar
              </Button>
            ) : undefined
          }
        >
          {!citizen ? (
            <>
              <form onSubmit={identify} className="space-y-2.5">
                <label className="text-xs font-bold text-forest" htmlFor="ra">
                  ID ou RA do cidadão
                </label>
                <Input
                  id="ra"
                  value={ra}
                  onChange={(e) => setRa(e.target.value)}
                  placeholder="Ex.: 12526149232"
                  className="font-mono tracking-wide"
                  required
                />
                <Button type="submit" className="w-full">
                  <UserCheck /> Identificar cidadão
                </Button>
              </form>

              {/* Teclado numérico touch */}
              <div className="mt-3 grid grid-cols-3 gap-1.5" aria-label="Teclado numérico">
                {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
                  <Button
                    key={d}
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 font-mono text-sm font-extrabold"
                    onClick={() => appendDigit(d)}
                  >
                    {d}
                  </Button>
                ))}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-9 text-xs font-bold text-muted-foreground"
                  onClick={clearDigits}
                >
                  Limpar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 font-mono text-sm font-extrabold"
                  onClick={() => appendDigit("0")}
                >
                  0
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="h-9 text-xs font-extrabold"
                  disabled={!ra.trim()}
                  onClick={() => void identify()}
                >
                  Entrar
                </Button>
              </div>

              {/* Atalhos rápidos da equipe */}
              <div className="mt-3 border-t pt-3">
                <div className="mb-1.5 text-[10px] font-extrabold tracking-wide text-muted-foreground uppercase">
                  Acesso rápido da equipe
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {QUICK_TEAM.map((member) => (
                    <Button
                      key={member.ra}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 justify-start truncate px-2.5 text-xs"
                      onClick={() => void quickLogin(member.ra, member.name)}
                    >
                      {member.name}
                    </Button>
                  ))}
                </div>
              </div>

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
            </>
          ) : (
            <div className="space-y-3">
              {/* Perfil e Saldo + Cashback */}
              <div className="overflow-hidden rounded-xl border border-primary/15 bg-secondary/60">
                <div className="flex items-center gap-3 p-3.5">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-sm font-extrabold text-primary-foreground uppercase">
                    {citizen.name.charAt(0)}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-extrabold text-forest">{citizen.name}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                      ID #{citizen.ra}
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-primary/10 bg-card/70 px-3.5 py-3">
                  <div>
                    <div className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                      Saldo EcoPoints
                    </div>
                    <div className="text-base font-extrabold text-primary tabular-nums">
                      {citizen.points} <span className="text-[10px] text-forest">pts</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-bold tracking-wide text-muted-foreground uppercase">
                      Cashback estimado
                    </div>
                    <div className="text-base font-extrabold text-forest tabular-nums">
                      {brl(citizen.points * 0.1)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center justify-between border-t border-primary/10 bg-card/40 px-3.5 py-2">
                  <span className="text-[11px] text-muted-foreground">Situação cadastral</span>
                  <Badge variant={citizen.status === "ativo" ? "default" : "destructive"}>
                    {citizen.status}
                  </Badge>
                </div>
              </div>

              {/* Voucher recém-gerado */}
              {latestVoucher && (
                <div className="rounded-xl border border-lime bg-lime/20 p-3 text-xs">
                  <div className="flex items-center justify-between gap-2 font-extrabold text-forest">
                    <span className="flex items-center gap-1.5">
                      <Ticket className="size-4 text-primary" /> Voucher gerado
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="h-7 gap-1 px-2 text-[11px]"
                      onClick={() => void copyVoucher(latestVoucher.code)}
                    >
                      {copiedCode === latestVoucher.code ? (
                        <>
                          <Check className="size-3" /> Copiado
                        </>
                      ) : (
                        <>
                          <Copy className="size-3" /> Copiar
                        </>
                      )}
                    </Button>
                  </div>
                  <div className="mt-1.5 font-mono text-sm font-extrabold tracking-wider text-forest">
                    {latestVoucher.code}
                  </div>
                  <div className="mt-1 text-[11px] text-muted-foreground">
                    {latestVoucher.reward_title}
                    {latestVoucher.expires_at ? ` · válido até ${dateOnly(latestVoucher.expires_at)}` : ""}
                  </div>
                </div>
              )}

              {/* Resgate de benefícios */}
              <div className="rounded-xl border bg-card p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-extrabold text-forest">
                    <Gift className="size-3.5 text-primary" /> Resgatar benefícios
                  </span>
                  <span className="text-[10px] font-semibold text-muted-foreground">
                    R$ 0,10 / pt
                  </span>
                </div>
                {activeRewards.length === 0 ? (
                  <p className="rounded-lg bg-muted/50 p-2.5 text-[11px] leading-relaxed text-muted-foreground">
                    Nenhuma recompensa ativa no momento. 
                  </p>
                ) : (
                  <div className="space-y-1.5">
                    {activeRewards.map((r) => {
                      const eligible = citizen.status === "ativo" && canRedeem(r, citizen.points);
                      return (
                        <div
                          key={r.id}
                          className="flex items-center justify-between gap-2 rounded-lg border bg-muted/25 p-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold text-forest">{r.title}</div>
                            <div className="text-[10px] text-muted-foreground">
                              {REWARD_CATEGORIES[r.category_id as keyof typeof REWARD_CATEGORIES] ??
                                r.category_id}{" "}
                              · {r.stock} un.
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant={eligible ? "default" : "outline"}
                            className="h-7 shrink-0 px-2.5 text-[11px]"
                            disabled={!eligible || redeemingId === r.id}
                            onClick={() => void handleRedeem(r)}
                          >
                            {redeemingId === r.id ? (
                              <Loader2 className="size-3 animate-spin" />
                            ) : (
                              `${r.cost_points} pts`
                            )}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}

                {!!redemptions.data?.length && (
                  <div className="mt-3 border-t pt-2.5">
                    <div className="mb-1.5 text-[10px] font-extrabold tracking-wide text-muted-foreground uppercase">
                      Últimos cupons do cidadão
                    </div>
                    <div className="space-y-1">
                      {redemptions.data.map((item) => {
                        const st = redemptionStatus(item);
                        return (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 rounded-md bg-muted/40 px-2 py-1 text-[11px]"
                          >
                            <span className="truncate font-mono font-bold text-forest">
                              {item.code.slice(0, 12)}…
                            </span>
                            <Badge
                              variant={st === "disponivel" ? "lime" : "outline"}
                              className="h-5 text-[10px]"
                            >
                              {STATUS_LABEL[st] ?? st}
                            </Badge>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="mt-4 flex gap-2 rounded-lg bg-muted/60 p-3 text-[11px] leading-relaxed text-muted-foreground">
            <UserCheck className="mt-0.5 size-3.5 shrink-0" />
            Identificação feita por ID/RA do cidadão, sem coleta de biometria facial.
          </div>
        </Panel>

        {/* COLUNA 2: TRIAGEM ÓPTICA E SENSOR DE PRESENÇA */}
        <Panel
          title="2 · Triagem óptica"
          icon={Camera}
          tone="tech"
          action={
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={presenceActive ? "default" : "outline"}
                className="h-7 gap-1.5 px-2.5 text-[11px]"
                onClick={() => void togglePresenceSensor()}
              >
                <Radar className={`size-3.5 ${presenceActive ? "animate-pulse" : ""}`} />
                {presenceActive ? "Sensor de presença: ligado" : "Sensor de presença: desligado"}
              </Button>
              <Badge variant="outline" className="gap-1.5 border-tech/20 text-tech">
                <span
                  className={`size-1.5 rounded-full ${ai.data?.online ? "bg-tech" : "bg-muted-foreground"}`}
                />
                {aiLabel}
              </Badge>
            </div>
          }
        >
          <div className="relative aspect-[3/4] min-h-[300px] overflow-hidden rounded-xl border border-camera/20 bg-camera text-camera-foreground shadow-inner sm:aspect-video sm:min-h-0">
            {stream ? (
              <video ref={videoRef} autoPlay playsInline muted className="size-full bg-black object-contain" />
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
                    <Button size="sm" variant="hero" onClick={() => void startCamera()}>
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

            {presenceDetected && !scanning && (
              <div className="absolute top-3 left-1/2 -translate-x-1/2 animate-pulse rounded-full bg-primary px-3.5 py-1 text-xs font-extrabold text-primary-foreground shadow-md">
                Objeto detectado…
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
                  Analisando resíduo…
                </div>
              </div>
            )}
          </div>

          <canvas ref={motionCanvasRef} width={64} height={48} className="hidden" />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileUpload}
          />

          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="hero" onClick={() => void scan()} disabled={!canScanCamera}>
              <ScanLine /> {scanning ? "Escaneando…" : "Escanear resíduo"}
            </Button>
            {stream && (
              <Button variant="outline" onClick={() => void flipCamera()}>
                <SwitchCamera /> Virar câmera
              </Button>
            )}
            <Button
              variant="secondary"
              disabled={!canClassify}
              onClick={() => fileInputRef.current?.click()}
            >
              <ImageUp /> Enviar foto
            </Button>
            <Button
              variant={offlineTray ? "secondary" : "outline"}
              onClick={() => {
                playSound("click");
                setOfflineTray((v) => !v);
              }}
            >
              <FlaskConical /> Simulação offline
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                playSound("click");
                setDemo(true);
              }}
            >
              <PlayCircle /> Demonstração guiada
            </Button>
          </div>

          {/* Bandeja de contingência offline (em memória) */}
          {offlineTray && (
            <div className="mt-3 rounded-xl border border-dashed border-primary/30 bg-muted/45 p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-forest">
                  Cenários simulados de contingência (offline)
                </span>
                <Badge variant="warning" className="text-[10px]">
                  Apenas em memória
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2">
                {OFFLINE_SCENARIOS.map((sc) => (
                  <Button
                    key={sc.id}
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={() => runOfflineSimulation(sc)}
                  >
                    {sc.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {!citizen && (
            <p className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-warning" />
              Identifique o cidadão antes de escanear ou enviar uma foto.
            </p>
          )}
          {citizen && !ai.data?.online && (
            <p className="mt-3 rounded-lg bg-tech-soft p-2.5 text-xs leading-relaxed text-tech">
              O escaneamento real fica disponível quando o serviço de IA estiver conectado. Use{" "}
              <strong>Simulação offline</strong> para demonstrar sem conexão.
            </p>
          )}
          {scanError && (
            <p className="mt-3 rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">
              {scanError}
            </p>
          )}
        </Panel>

        {/* COLUNA 3: RESULTADO E ECOPOINTS */}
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
              {result.simulated && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-warning/30 bg-warning-soft px-3 py-2 text-xs font-semibold text-warning-foreground">
                  <span className="flex items-center gap-1.5">
                    <FlaskConical className="size-3.5" /> Simulação offline
                  </span>
                  <span>Não grava no banco</span>
                </div>
              )}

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
                    {resolvedPoints != null ? `${resolvedPoints} pts` : "—"}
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
                    resolvedDestination
                      ? DESTINATION_LABEL[resolvedDestination]
                      : "Regra não configurada"
                  }
                />
                <Row
                  icon={CheckCircle2}
                  k="Status"
                  v={
                    result.simulated
                      ? "Pré-visualização em memória"
                      : ruleReady
                        ? resolvedDestination === "nao_reciclavel"
                          ? "Não reciclável"
                          : "Aguardando confirmação"
                        : "Não pode ser registrado"
                  }
                />
              </div>
              <div className="grid gap-2 pt-1">
                {result.simulated ? (
                  <Button className="w-full" onClick={cancel}>
                    <CheckCircle2 /> Concluir simulação
                  </Button>
                ) : (
                  <>
                    <Button className="w-full" disabled={!ruleReady || saving} onClick={confirm}>
                      <CheckCircle2 /> {saving ? "Registrando…" : "Confirmar descarte"}
                    </Button>
                    <Button variant="outline" className="w-full" onClick={cancel}>
                      <XCircle /> Cancelar
                    </Button>
                  </>
                )}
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

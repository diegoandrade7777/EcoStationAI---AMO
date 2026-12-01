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
        const maxSide = 512;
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
    c.width = 480;
    c.height = Math.round((480 * v.videoHeight) / v.videoWidth);
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.72);
  }
  async function scan() {
    setScanError(null);
    setResult(null);
    setScanning(true);
    try {
      const frame = grab();
      if (!frame) throw new Error("Câmera sem imagem.");
      setShots([frame]);
      const res = await classifyFn({ data: { images: [frame] } });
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
        ? "Gemini Visão conectado"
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
                    <SelectItem key={

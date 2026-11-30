import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, FlaskConical } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";

// Illustrative only: in-memory, never written to the database.
const STEPS = [
  {
    t: "1. Identificação",
    d: "O cidadão informa seu RA. Exemplo ilustrativo: RA •••123, “Cidadão Exemplo”.",
  },
  { t: "2. Apresentação do resíduo", d: "O resíduo é posicionado diante da câmera da estação." },
  { t: "3. Captura", d: "A câmera registra 4 imagens do resíduo e as envia ao serviço de IA." },
  {
    t: "4. Classificação",
    d: "O modelo devolve material, categoria e confiança. Exemplo ilustrativo: Garrafa PET · Plástico.",
  },
  {
    t: "5. Regras",
    d: "As regras configuradas pelos gestores definem destino (compartimento seco, Lava & Seca ou bloqueio) e pontos.",
  },
  {
    t: "6. Confirmação",
    d: "O cidadão confirma; o descarte é registrado e o saldo de EcoPoints atualizado.",
  },
  {
    t: "7. Gestão",
    d: "Gestão e ESG e a Área dos Gestores passam a refletir o novo registro automaticamente.",
  },
];

export function DemoGuide({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const [i, setI] = useState(0);
  const step = STEPS[i]!;
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) setI(0);
      }}
    >
      <DialogContent className="overflow-hidden p-0 sm:rounded-2xl">
        <div className="h-1.5 bg-lime" />
        <div className="space-y-5 p-6">
          <DialogHeader>
            <Badge variant="warning" className="w-fit gap-1.5">
              <FlaskConical className="size-3" /> Modo demonstração · ilustrativo
            </Badge>
            <div className="pt-3">
              <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                <span>
                  Etapa {i + 1} de {STEPS.length}
                </span>
                <span>{Math.round(((i + 1) / STEPS.length) * 100)}%</span>
              </div>
              <Progress value={((i + 1) / STEPS.length) * 100} className="h-1.5" />
            </div>
            <DialogTitle className="pt-3 text-2xl font-extrabold text-forest">
              {step.t}
            </DialogTitle>
            <DialogDescription className="pt-2 text-sm leading-relaxed">
              {step.d}
            </DialogDescription>
          </DialogHeader>
          <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">
            Nada é gravado e nenhum ponto é atribuído durante a demonstração.
          </p>
          <div className="flex justify-between gap-3 border-t pt-4">
            <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}>
              <ArrowLeft /> Voltar
            </Button>
            {i < STEPS.length - 1 ? (
              <Button onClick={() => setI(i + 1)}>
                Próximo <ArrowRight />
              </Button>
            ) : (
              <Button onClick={() => onOpenChange(false)}>
                <Check /> Encerrar
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

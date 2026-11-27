import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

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
      <DialogContent>
        <DialogHeader>
          <Badge variant="outline" className="w-fit border-warning text-warning-foreground">
            Modo demonstração · ilustrativo
          </Badge>
          <DialogTitle>{step.t}</DialogTitle>
          <DialogDescription>{step.d}</DialogDescription>
        </DialogHeader>
        <p className="text-xs text-muted-foreground">
          Nada é gravado e nenhum ponto é atribuído durante a demonstração.
        </p>
        <div className="flex justify-between">
          <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}>
            Voltar
          </Button>
          {i < STEPS.length - 1 ? (
            <Button onClick={() => setI(i + 1)}>Próximo</Button>
          ) : (
            <Button onClick={() => onOpenChange(false)}>Encerrar</Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

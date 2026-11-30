import { ShieldAlert, Clock3 } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export function NoAccess() {
  return (
    <div className="panel page-enter mx-auto mt-10 max-w-lg overflow-hidden text-center">
      <div className="border-b bg-warning-soft px-8 pt-8 pb-6">
        <span className="mx-auto grid size-16 place-items-center rounded-2xl bg-warning/20 text-warning-foreground">
          <ShieldAlert className="size-8" />
        </span>
        <Badge variant="warning" className="mt-4 gap-1.5">
          <Clock3 className="size-3" /> Liberação pendente
        </Badge>
      </div>
      <div className="p-7">
        <h1 className="text-xl font-extrabold tracking-tight text-forest">
          Conta aguardando liberação
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          Sua conta foi criada, mas ainda não tem permissão. Peça a um administrador para liberar
          seu acesso na Área dos Gestores.
        </p>
      </div>
    </div>
  );
}

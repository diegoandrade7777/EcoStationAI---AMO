import { ShieldAlert } from "lucide-react";
export function NoAccess() {
  return (
    <div className="panel mx-auto mt-10 max-w-md p-8 text-center">
      <ShieldAlert className="mx-auto mb-3 size-8 text-warning-foreground" />
      <h1 className="text-lg font-bold">Conta aguardando liberação</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Sua conta foi criada, mas ainda não tem permissão. Peça a um administrador para liberar seu
        acesso na Área dos Gestores.
      </p>
    </div>
  );
}

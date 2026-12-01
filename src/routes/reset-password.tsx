import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BrandLogo } from "@/components/ecostation/brand-logo";
import { pageHead } from "@/lib/ecostation";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Nova senha", "Defina uma nova senha de acesso à EcoStation AI."),
  component: Reset,
});
function Reset() {
  const [pw, setPw] = useState("");
  const navigate = useNavigate();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw });
    if (error) return void toast.error(error.message);
    toast.success("Senha atualizada.");
    navigate({ to: "/totem" });
  }
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 py-8">
      <form onSubmit={submit} className="panel page-enter w-full max-w-md overflow-hidden p-0">
        <div className="bg-forest px-7 py-6 text-center">
          <BrandLogo className="mx-auto h-36 w-[210px] rounded-2xl bg-forest p-4" />
        </div>
        <div className="space-y-5 p-6 sm:p-7">
          <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
            <KeyRound className="size-5" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-[-0.035em] text-forest">
              Definir nova senha
            </h1>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Escolha uma senha com pelo menos 8 caracteres.
            </p>
          </div>
          <Input
            type="password"
            required
            minLength={8}
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            placeholder="Nova senha"
            aria-label="Nova senha"
            autoComplete="new-password"
          />
          <Button type="submit" className="w-full">
            <KeyRound /> Salvar nova senha
          </Button>
        </div>
      </form>
    </div>
  );
}

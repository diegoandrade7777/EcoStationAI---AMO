import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
    <div className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="panel w-full max-w-sm space-y-4 p-6">
        <h1 className="text-lg font-bold">Definir nova senha</h1>
        <Input
          type="password"
          required
          minLength={8}
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="Nova senha"
        />
        <Button type="submit" className="w-full">
          Salvar senha
        </Button>
      </form>
    </div>
  );
}

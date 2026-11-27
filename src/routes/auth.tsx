import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Recycle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pageHead } from "@/lib/ecostation";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s["redirect"] === "string" ? (s["redirect"] as string) : undefined,
  }),
  head: () => pageHead("Entrar", "Acesso da equipe à aplicação operacional da EcoStation AI."),
  component: AuthPage,
});

function AuthPage() {
  const { redirect: back } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === "in") {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const target = back && back.startsWith("/") && !back.startsWith("//") ? back : "/totem";
        navigate({ to: target });
      } else if (mode === "up") {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) throw error;
        toast.success("Conta criada. Confirme pelo link enviado ao seu e-mail.");
        setMode("in");
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) throw error;
        toast.success("Enviamos um link de redefinição para seu e-mail.");
        setMode("in");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha na autenticação");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <form onSubmit={submit} className="panel w-full max-w-sm space-y-4 p-6">
        <div className="flex items-center gap-2 font-extrabold text-forest">
          <span className="grid size-9 place-items-center rounded-lg bg-primary text-primary-foreground">
            <Recycle className="size-4" />
          </span>
          EcoStation <span className="text-primary">AI</span>
        </div>
        <div>
          <h1 className="text-lg font-bold">
            {mode === "in" ? "Entrar" : mode === "up" ? "Criar conta da equipe" : "Recuperar senha"}
          </h1>
          <p className="text-xs text-muted-foreground">
            Acesso restrito a operadores e administradores.
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        {mode !== "forgot" && (
          <div className="space-y-1.5">
            <Label htmlFor="pw">Senha</Label>
            <Input
              id="pw"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {mode === "in" ? "Entrar" : mode === "up" ? "Criar conta" : "Enviar link"}
        </Button>
        <div className="flex justify-between text-xs">
          <button
            type="button"
            className="text-primary hover:underline"
            onClick={() => setMode(mode === "up" ? "in" : "up")}
          >
            {mode === "up" ? "Já tenho conta" : "Criar conta"}
          </button>
          <button
            type="button"
            className="text-muted-foreground hover:underline"
            onClick={() => setMode("forgot")}
          >
            Esqueci a senha
          </button>
        </div>
      </form>
    </div>
  );
}

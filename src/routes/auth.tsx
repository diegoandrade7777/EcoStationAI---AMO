import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight,  LockKeyhole, Mail, RotateCcw, ShieldCheck, User } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BrandLogo } from "@/components/ecostation/brand-logo";
import { pageHead } from "@/lib/ecostation";
import { useServerFn } from "@tanstack/react-start";
import { registerCitizenAccount } from "@/lib/totem.functions";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => ({
    redirect: typeof s["redirect"] === "string" ? (s["redirect"] as string) : undefined,
  }),
  head: () => pageHead("Entrar", "Acesse o Totem de reciclagem ou a área de gestão da EcoStation AI."),
  component: AuthPage,
});

function AuthPage() {
  const { redirect: back } = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const registerFn = useServerFn(registerCitizenAccount);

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
      const cleanName = name.trim();
        await registerFn({ data: { name: cleanName, email: email.trim(), password } });
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        toast.success("Conta criada! Bem-vindo ao Totem EcoStation.");
        navigate({ to: "/totem" });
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

  async function quickEvaluatorAccess() {
    setBusy(true);
    try {
      const tag = Math.random().toString(36).slice(2, 6).toUpperCase();
      const guestEmail = `avaliador.${tag.toLowerCase()}.${Date.now().toString().slice(-4)}@ecostation.app`;
      const guestPassword = `Eco#${tag}2026!`;
      await registerFn({
        data: {
          name: `Avaliador ${tag}`,
          email: guestEmail,
          password: guestPassword,
        },
      });
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: guestEmail,
        password: guestPassword,
      });
      if (signInErr) throw signInErr;
      toast.success("Acesso rápido liberado! Bem-vindo ao Totem EcoStation.");
      const target = back && back.startsWith("/") && !back.startsWith("//") ? back : "/totem";
      navigate({ to: target });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Falha no acesso rápido");
      setBusy(false);
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-background px-4 py-8">
      <div className="pointer-events-none absolute top-0 right-0 size-80 translate-x-1/3 -translate-y-1/3 rounded-full bg-lime/10 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-0 size-80 -translate-x-1/3 translate-y-1/3 rounded-full bg-tech/10 blur-3xl" />
      <form
        onSubmit={submit}
        className="panel page-enter relative w-full max-w-md overflow-hidden p-0"
      >
        <div className="bg-forest px-7 py-6 text-center">
          <BrandLogo className="mx-auto h-36 w-[210px] rounded-2xl bg-forest p-4" />
          <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] font-bold tracking-[0.16em] text-primary-foreground/60 uppercase">
            <ShieldCheck className="size-3.5 text-lime" /> Coleta Inteligente & EcoPoints
          </div>
        </div>
        <div className="space-y-4 p-6 sm:p-7">
          <div>
            <div className="mb-1 text-[10px] font-extrabold tracking-[0.14em] text-primary uppercase">
              {mode === "up" ? "Cadastro rápido" : "Acesso ao Totem"}
            </div>
            <h1 className="text-2xl font-extrabold tracking-[-0.035em] text-forest">
              {mode === "in"
                ? "Bem-vindo à EcoStation"
                : mode === "up"
                  ? "Criar conta gratuita"
                  : "Recuperar senha"}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {mode === "up"
                ? "Crie sua conta para usar o Totem e acumular EcoPoints. Seu ID sequencial é gerado automaticamente pela ordem de criação da conta."
                : "Entre para acessar o Totem de reciclagem (ou painel administrativo, se gestor)."}
            </p>
          </div>
          {mode === "up" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-xs font-bold text-forest">
                  Nome
                </Label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
                  <Input
                    id="name"
                    type="text"
                    required
                    className="pl-9"
                    placeholder="Seu nome completo"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-xs font-bold text-forest">
              E-mail
            </Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                required
                className="pl-9"
                placeholder="voce@email.com"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          {mode !== "forgot" && (
            <div className="space-y-1.5">
              <Label htmlFor="pw" className="text-xs font-bold text-forest">
                Senha
              </Label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
                <Input
                  id="pw"
                  type="password"
                  required
                  className="pl-9"
                  placeholder="Digite sua senha"
                  autoComplete={mode === "in" ? "current-password" : "new-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>
          )}
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? (
              <RotateCcw className="animate-spin" />
            ) : mode === "forgot" ? (
              <Mail />
            ) : (
              <ArrowRight />
            )}
            {busy
              ? "Aguarde…"
              : mode === "in"
                ? "Entrar no Totem"
                : mode === "up"
                  ? "Criar conta e começar"
                  : "Enviar link de recuperação"}
          </Button>
          {mode !== "forgot" && (
            <>
              <div className="relative flex items-center py-0.5">
                <div className="grow border-t border-border" />
                <span className="mx-2.5 text-[10px] font-bold text-muted-foreground uppercase">ou</span>
                <div className="grow border-t border-border" />
              </div>
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={busy}
                onClick={() => void quickEvaluatorAccess()}
              >
                <ArrowRight />
                Acesso rápido (Avaliador / 1 clique)
              </Button>
            </>
          )}
          

          <div className="flex justify-between gap-3 border-t pt-4 text-xs font-semibold">
            <button
              type="button"
              className="text-primary transition-colors hover:text-forest hover:underline"
              onClick={() => setMode(mode === "up" ? "in" : "up")}
            >
              {mode === "up" ? "Já tenho conta" : "Criar conta gratuita"}
            </button>
            <button
              type="button"
              className="text-muted-foreground transition-colors hover:text-forest hover:underline"
              onClick={() => setMode("forgot")}
            >
              Esqueci a senha
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}


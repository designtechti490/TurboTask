import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { AuthState } from "@/features/auth/use-auth";

interface AuthPageProps {
  auth: AuthState;
  onBack?: () => void;
}

export function AuthPage({ auth, onBack }: AuthPageProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <main className="flex min-h-screen items-center justify-center bg-linear-to-r from-blue-500 to-purple-500 p-4 text-white">
      <form
        onSubmit={auth.submit}
        className="w-full max-w-sm space-y-4 rounded-2xl border border-white/10 bg-blue-950/60 p-6 shadow-2xl"
      >
        <div className="text-center">
          <h1 className="text-3xl font-bold italic tracking-tight">
            ✅ TurboTask
          </h1>
          <p className="mt-2 text-sm text-white/70">
            {auth.isSignUp ? "Crie sua conta" : "Entre para acessar suas tarefas"}
          </p>
        </div>

        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="w-full text-xs text-white/70 underline hover:text-white"
          >
            Voltar para a página inicial
          </button>
        )}

        <Input
          type="email"
          autoComplete="email"
          placeholder="Seu e-mail"
          aria-label="Seu e-mail"
          value={auth.email}
          onChange={(event) => auth.setEmail(event.target.value)}
          required
        />
        <div className="relative">
          <Input
            type={showPassword ? "text" : "password"}
            autoComplete={auth.isSignUp ? "new-password" : "current-password"}
            placeholder="Sua senha (mín. 6 caracteres)"
            aria-label="Sua senha"
            value={auth.password}
            onChange={(event) => auth.setPassword(event.target.value)}
            minLength={6}
            required
            className="pr-11"
          />
          <button
            type="button"
            onClick={() => setShowPassword((visible) => !visible)}
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
            aria-pressed={showPassword}
            className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-white/65 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
          >
            {showPassword ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}
          </button>
        </div>

        {auth.error && (
          <p role="alert" className="text-sm text-red-300">
            {auth.error}
          </p>
        )}
        {auth.notice && (
          <p role="status" className="text-sm text-green-200">
            {auth.notice}
          </p>
        )}

        <Button
          type="submit"
          className="w-full bg-white font-bold text-black hover:bg-blue-100"
          disabled={auth.submitting}
        >
          {auth.submitting
            ? "Aguarde..."
            : auth.isSignUp
              ? "Cadastrar"
              : "Entrar"}
        </Button>

        <button
          type="button"
          onClick={auth.toggleSignUp}
          className="w-full text-xs text-white/70 underline hover:text-white"
        >
          {auth.isSignUp
            ? "Já tem conta? Fazer login"
            : "Não tem conta? Cadastre-se"}
        </button>
      </form>
    </main>
  );
}

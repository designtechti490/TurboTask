import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import {
  BadgeCheck,
  CreditCard,
  Eye,
  EyeOff,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Unplug,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/lib/supabase";

interface AccountPanelProps {
  user: User;
  avatarUrl: string | null;
  target?: "profile" | "settings" | "integrations";
}

const avatarExtensions: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function showError(title: string, message: string) {
  toast(title, {
    description: message,
    style: { background: "#7f1d1d", color: "white" },
  });
}

export function AccountPanel({
  user,
  avatarUrl,
  target,
}: AccountPanelProps) {
  const [username, setUsername] = useState(
    typeof user.user_metadata.username === "string"
      ? user.user_metadata.username
      : "",
  );
  const [email, setEmail] = useState(user.email ?? "");
  const [newPassword, setNewPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showPasswordConfirmation, setShowPasswordConfirmation] =
    useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  useEffect(() => {
    setEmail(user.email ?? "");
  }, [user.email]);

  useEffect(() => {
    if (!target) return;

    const targetId =
      target === "profile"
        ? "account-profile"
        : target === "integrations"
          ? "account-integrations"
          : "account-settings";
    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(targetId)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [target]);

  const updateProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedUsername = username.trim();
    if (!trimmedUsername) {
      showError("Nome de usuário inválido", "Informe um nome de usuário.");
      return;
    }

    setSavingProfile(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, username: trimmedUsername },
      });

      if (error) {
        showError("Não foi possível salvar o perfil", error.message);
        return;
      }

      setUsername(trimmedUsername);
      toast("Perfil atualizado", {
        description: "Seu nome de usuário foi salvo.",
      });
    } catch (error) {
      showError(
        "Não foi possível salvar o perfil",
        error instanceof Error ? error.message : "Tente novamente.",
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const updateEmail = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const newEmail = email.trim();
    if (!newEmail || newEmail.toLowerCase() === user.email?.toLowerCase()) {
      return;
    }

    setSavingEmail(true);
    try {
      const { error } = await supabase.auth.updateUser({ email: newEmail });
      if (error) {
        showError("Não foi possível atualizar o e-mail", error.message);
        return;
      }

      toast("Confirme seu novo e-mail", {
        description:
          "Enviamos uma mensagem para confirmar a alteração. O endereço da conta muda após a confirmação.",
      });
    } catch (error) {
      showError(
        "Não foi possível atualizar o e-mail",
        error instanceof Error ? error.message : "Tente novamente.",
      );
    } finally {
      setSavingEmail(false);
    }
  };

  const updatePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (newPassword.length < 6) {
      showError("Senha muito curta", "A senha deve ter pelo menos 6 caracteres.");
      return;
    }
    if (newPassword !== passwordConfirmation) {
      showError("As senhas não conferem", "Confirme a nova senha corretamente.");
      return;
    }

    setSavingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (error) {
        showError("Não foi possível atualizar a senha", error.message);
        return;
      }

      setNewPassword("");
      setPasswordConfirmation("");
      toast("Senha atualizada");
    } catch (error) {
      showError(
        "Não foi possível atualizar a senha",
        error instanceof Error ? error.message : "Tente novamente.",
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const uploadAvatar = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;

    const extension = avatarExtensions[file.type];
    if (!extension) {
      showError(
        "Formato de imagem não suportado",
        "Escolha uma imagem PNG, JPG ou WebP.",
      );
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      showError("Imagem muito grande", "O tamanho máximo da imagem é 5 MB.");
      return;
    }

    setUploadingAvatar(true);
    const attachmentId =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const path = `${user.id}/${attachmentId}.${extension}`;
    try {
      const { error: uploadError } = await supabase.storage
        .from("avatars")
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (uploadError) {
        showError("Não foi possível enviar a foto", uploadError.message);
        return;
      }

      const { error: metadataError } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, avatar_path: path },
      });

      if (metadataError) {
        const { error: cleanupError } = await supabase.storage
          .from("avatars")
          .remove([path]);
        showError(
          "Não foi possível salvar a foto no perfil",
          cleanupError
            ? `${metadataError.message} A limpeza do arquivo também falhou: ${cleanupError.message}`
            : metadataError.message,
        );
        return;
      }

      const previousPath = user.user_metadata.avatar_path;
      if (
        typeof previousPath === "string" &&
        previousPath.startsWith(`${user.id}/`) &&
        previousPath !== path
      ) {
        const { error: removalError } = await supabase.storage
          .from("avatars")
          .remove([previousPath]);
        if (removalError) {
          showError(
            "Foto atualizada, mas não foi possível remover a anterior",
            removalError.message,
          );
          return;
        }
      }

      toast("Foto de perfil atualizada");
    } catch (error) {
      showError(
        "Não foi possível enviar a foto",
        error instanceof Error ? error.message : "Tente novamente.",
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <section
      id="account-profile"
      className="mx-auto mt-8 w-full max-w-3xl space-y-6"
    >
      <div>
        <h2 className="text-2xl font-bold">Perfil e configurações</h2>
        <p className="mt-1 text-sm text-white/70">
          Gerencie seus dados, acesso e preferências da conta.
        </p>
      </div>

      <Card className="gap-5 rounded-2xl border-white/10 bg-blue-950/70 p-6 text-white shadow-xl">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full border border-white/15 bg-white/10 text-2xl font-bold text-white">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt="Foto de perfil"
                className="size-full object-cover"
              />
            ) : (
              (username || user.email || "U").slice(0, 1).toUpperCase()
            )}
          </div>
          <div>
            <h3 className="text-lg font-semibold">Foto de perfil</h3>
            <p className="mt-1 text-sm text-white/65">
              PNG, JPG ou WebP. Tamanho máximo de 5 MB.
            </p>
            <label className="mt-3 inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md bg-white/10 px-3 text-sm font-medium transition hover:bg-white/20 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-white">
              {uploadingAvatar ? (
                <LoaderCircle className="size-4 animate-spin" />
              ) : (
                <ImagePlus className="size-4" />
              )}
              {uploadingAvatar ? "Enviando..." : "Alterar foto"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Alterar foto de perfil"
                disabled={uploadingAvatar}
                onChange={uploadAvatar}
              />
            </label>
          </div>
        </div>

        <form onSubmit={updateProfile} className="space-y-4 border-t border-white/10 pt-5">
          <div className="space-y-2">
            <label htmlFor="account-username" className="text-sm font-medium">
              Nome de usuário
            </label>
            <Input
              id="account-username"
              autoComplete="nickname"
              maxLength={32}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Como devemos chamar você?"
              required
              className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
            />
          </div>
          <Button
            type="submit"
            disabled={savingProfile}
            className="bg-white font-semibold text-blue-950 hover:bg-blue-100"
          >
            {savingProfile && <LoaderCircle className="size-4 animate-spin" />}
            Salvar perfil
          </Button>
        </form>
      </Card>

      <Card
        id="account-settings"
        className="gap-5 rounded-2xl border-white/10 bg-blue-950/70 p-6 text-white shadow-xl"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-blue-400/10 text-blue-200">
            <Mail className="size-5" />
          </span>
          <div>
            <h3 className="text-lg font-semibold">E-mail da conta</h3>
            <p className="text-sm text-white/65">
              Será necessário confirmar a alteração pelo e-mail recebido.
            </p>
          </div>
        </div>
        <form
          onSubmit={updateEmail}
          className="flex flex-col gap-3 sm:flex-row sm:items-end"
        >
          <div className="flex-1 space-y-2">
            <label htmlFor="account-email" className="text-sm font-medium">
              Novo e-mail
            </label>
            <Input
              id="account-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="border-white/20 bg-white/5 text-white placeholder:text-white/40"
            />
          </div>
          <Button
            type="submit"
            disabled={savingEmail || email.trim() === user.email}
            className="bg-white font-semibold text-blue-950 hover:bg-blue-100"
          >
            {savingEmail && <LoaderCircle className="size-4 animate-spin" />}
            Atualizar e-mail
          </Button>
        </form>
      </Card>

      <Card className="gap-5 rounded-2xl border-white/10 bg-blue-950/70 p-6 text-white shadow-xl">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-violet-400/10 text-violet-200">
            <LockKeyhole className="size-5" />
          </span>
          <div>
            <h3 className="text-lg font-semibold">Senha</h3>
            <p className="text-sm text-white/65">
              Escolha uma senha com pelo menos 6 caracteres.
            </p>
          </div>
        </div>
        <form onSubmit={updatePassword} className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label htmlFor="account-new-password" className="text-sm font-medium">
              Nova senha
            </label>
            <div className="relative">
              <Input
                id="account-new-password"
                type={showNewPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={6}
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                required
                className="border-white/20 bg-white/5 pr-11 text-white placeholder:text-white/40"
              />
              <button
                type="button"
                onClick={() => setShowNewPassword((visible) => !visible)}
                aria-label={
                  showNewPassword ? "Ocultar nova senha" : "Mostrar nova senha"
                }
                aria-pressed={showNewPassword}
                aria-controls="account-new-password"
                className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-white/65 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
              >
                {showNewPassword ? (
                  <EyeOff aria-hidden="true" className="size-4" />
                ) : (
                  <Eye aria-hidden="true" className="size-4" />
                )}
              </button>
            </div>
          </div>
          <div className="space-y-2">
            <label
              htmlFor="account-confirm-password"
              className="text-sm font-medium"
            >
              Confirmar nova senha
            </label>
            <div className="relative">
              <Input
                id="account-confirm-password"
                type={showPasswordConfirmation ? "text" : "password"}
                autoComplete="new-password"
                minLength={6}
                value={passwordConfirmation}
                onChange={(event) => setPasswordConfirmation(event.target.value)}
                required
                className="border-white/20 bg-white/5 pr-11 text-white placeholder:text-white/40"
              />
              <button
                type="button"
                onClick={() =>
                  setShowPasswordConfirmation((visible) => !visible)
                }
                aria-label={
                  showPasswordConfirmation
                    ? "Ocultar confirmação da senha"
                    : "Mostrar confirmação da senha"
                }
                aria-pressed={showPasswordConfirmation}
                aria-controls="account-confirm-password"
                className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-white/65 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white"
              >
                {showPasswordConfirmation ? (
                  <EyeOff aria-hidden="true" className="size-4" />
                ) : (
                  <Eye aria-hidden="true" className="size-4" />
                )}
              </button>
            </div>
          </div>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              disabled={savingPassword}
              className="bg-white font-semibold text-blue-950 hover:bg-blue-100"
            >
              {savingPassword && (
                <LoaderCircle className="size-4 animate-spin" />
              )}
              Atualizar senha
            </Button>
          </div>
        </form>
      </Card>

      <Card
        id="account-integrations"
        className="gap-4 rounded-2xl border-white/10 bg-blue-950/70 p-6 text-white shadow-xl"
      >
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-cyan-400/10 text-cyan-200">
            <Unplug className="size-5" />
          </span>
          <div>
            <h3 className="text-lg font-semibold">Integrações / MCP</h3>
            <p className="text-sm text-white/65">
              Conecte ferramentas externas ao seu workspace.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-white/5 p-4">
          <div>
            <p className="font-semibold">Model Context Protocol</p>
            <p className="mt-1 text-sm text-white/55">
              Nenhuma integração MCP configurada nesta conta.
            </p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/70">
            Em breve
          </span>
        </div>
      </Card>

      <Card className="gap-4 rounded-2xl border-white/10 bg-blue-950/70 p-6 text-white shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-emerald-400/10 text-emerald-200">
              <CreditCard className="size-5" />
            </span>
            <div>
              <h3 className="text-lg font-semibold">Pagamentos</h3>
              <p className="text-sm text-white/65">
                Métodos de pagamento e histórico de cobranças.
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/70">
            <BadgeCheck className="size-3.5" />
            Em breve
          </span>
        </div>
        <p className="text-sm leading-6 text-white/60">
          A integração de pagamentos e o checkout serão adicionados
          futuramente. Nenhum método de pagamento está vinculado à sua conta.
        </p>
      </Card>
    </section>
  );
}

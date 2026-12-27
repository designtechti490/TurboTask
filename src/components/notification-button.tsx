import { useEffect, useState } from "react";
import { Bell, BellOff, BellRing } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

interface AppNotification {
  id: string;
  title: string;
  body: string | null;
  read_at: string | null;
  created_at: string;
}

async function subscribeToPush() {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
  await navigator.serviceWorker.register("/sw.js");
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY,
    }));
  const { error } = await supabase.rpc("save_push_subscription", {
    sub: subscription.toJSON(),
  });
  if (error) throw error;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function disablePush() {
  if (!("serviceWorker" in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  await subscription?.unsubscribe();
}

function reportPushError(error: { message: string }) {
  toast("Não foi possível ativar o push", { description: error.message });
}

export function NotificationButton({ userId }: { userId: string }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [error, setError] = useState<string | null>(null);
  const unread = items.filter((item) => !item.read_at).length;

  const supported = typeof window !== "undefined" && "Notification" in window;
  const [permission, setPermission] = useState<NotificationPermission>(
    supported ? Notification.permission : "denied",
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data, error } = await supabase
        .from("notifications")
        .select("id,title,body,read_at,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (!active) return;
      setError(error?.message ?? null);
      if (!error) setItems(data as AppNotification[]);
    };
    void load();

    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (
            payload.eventType === "INSERT" &&
            document.visibilityState === "visible"
          ) {
            const item = payload.new as AppNotification;
            toast(item.title, { description: item.body });
          }
          void load();
        },
      )
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  useEffect(() => {
    if (permission === "granted") subscribeToPush().catch(reportPushError);
  }, [permission, userId]);

  const markAllRead = async () => {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", userId)
      .is("read_at", null);
    if (error) {
      toast("Erro ao marcar como lidas", { description: error.message });
      return;
    }
    setItems((current) =>
      current.map((item) => ({ ...item, read_at: item.read_at ?? now })),
    );
  };

  const enable = async () => {
    if (!supported) {
      toast("Este navegador não suporta notificações.");
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result === "granted") {
      toast("Notificações permitidas neste navegador.");
    } else {
      toast("Notificações não permitidas", {
        description: "Libere nas permissões do site, no navegador.",
      });
    }
  };

  const Icon =
    permission === "granted"
      ? BellRing
      : permission === "denied"
        ? BellOff
        : Bell;
  const label =
    permission === "granted"
      ? "Notificações permitidas"
      : "Ativar notificações";

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="relative grid size-11 place-items-center rounded-xl bg-blue-950/50 text-white/70 transition hover:text-white"
        aria-label={`Notificações, ${unread} não lidas`}
        aria-expanded={open}
        title="Notificações"
      >
        <Icon className="size-5" />
        {unread > 0 && (
          <span className="absolute right-2 top-2 size-2 rounded-full bg-red-500" />
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-[calc(100%+8px)] z-50 w-72 rounded-xl border border-white/10 bg-slate-950 p-3 text-left shadow-2xl">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Notificações</h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="text-xs text-blue-200 hover:underline"
              >
                Marcar como lidas
              </button>
            )}
          </div>

          <ul className="max-h-72 divide-y divide-white/10 overflow-y-auto">
            {items.map((item) => (
              <li
                key={item.id}
                className={`py-2 ${item.read_at ? "opacity-50" : ""}`}
              >
                <p className="text-sm font-semibold">{item.title}</p>
                {item.body && (
                  <p className="text-xs text-white/70">{item.body}</p>
                )}
                <p className="text-[11px] text-white/45">
                  {new Date(item.created_at).toLocaleString("pt-BR")}
                </p>
              </li>
            ))}
          </ul>
          {(error || items.length === 0) && (
            <p className="py-3 text-center text-xs text-white/55">
              {error ? `Erro ao carregar: ${error}` : "Nenhuma notificação."}
            </p>
          )}

          {permission !== "granted" && (
            <button
              type="button"
              onClick={() => void enable()}
              className="mt-2 h-9 w-full rounded-md bg-white text-sm font-bold text-blue-950"
            >
              {label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

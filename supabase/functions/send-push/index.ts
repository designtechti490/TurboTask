import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const env = (name: string) => Deno.env.get(name)!;

webpush.setVapidDetails(
  env("VAPID_SUBJECT"),
  env("VAPID_PUBLIC_KEY"),
  env("VAPID_PRIVATE_KEY"),
);

const supabase = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));

Deno.serve(async (request) => {
  const secret = Deno.env.get("WEBHOOK_SECRET");
  if (!secret || request.headers.get("x-webhook-secret") !== secret) {
    return new Response("unauthorized", { status: 401 });
  }

  const { record } = await request.json();
  const { data, error } = await supabase
    .from("push_subscriptions")
    .select("endpoint,subscription")
    .eq("user_id", record.user_id);
  if (error) return new Response(error.message, { status: 500 });

  await Promise.all(
    data.map(async ({ endpoint, subscription }) => {
      try {
        await webpush.sendNotification(
          subscription,
          JSON.stringify({ title: record.title, body: record.body, id: record.id }),
        );
      } catch (pushError) {
        const status = (pushError as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
        } else {
          console.error(pushError);
        }
      }
    }),
  );

  // App mobile: serviço de push da Expo
  const { data: phones } = await supabase
    .from("expo_push_tokens")
    .select("token")
    .eq("user_id", record.user_id);
  if (phones?.length) {
    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        phones.map(({ token }) => ({
          to: token,
          title: record.title,
          body: record.body,
          sound: "default",
          channelId: "default",
        })),
      ),
    });
    const result = await response.json();
    console.log(JSON.stringify(result));
    for (const [index, ticket] of (result.data ?? []).entries()) {
      if (ticket.details?.error === "DeviceNotRegistered") {
        await supabase.from("expo_push_tokens").delete().eq("token", phones[index].token);
      }
    }
  }

  return new Response("ok");
});
self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window" });
      // Com o app visível, o toast já avisa
      if (windows.some((client) => client.visibilityState === "visible"))
        return;
      await self.registration.showNotification(data.title ?? "TurboTask", {
        body: data.body,
        tag: data.id,
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const [client] = await self.clients.matchAll({ type: "window" });
      return client ? client.focus() : self.clients.openWindow("/");
    })(),
  );
});

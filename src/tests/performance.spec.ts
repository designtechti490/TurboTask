import { expect, test, type Page } from "@playwright/test";

declare global {
  interface Window {
    __turboTaskPerformance: {
      firstContentfulPaintMs: number | null;
      largestContentfulPaintMs: number | null;
    };
  }
}

async function markPage(page: Page, name: string) {
  await page.evaluate((markName) => {
    performance.mark(markName);
  }, name);
}

test("mede login, criacao de tarefa e criacao de chamado", async ({
  page,
}, testInfo) => {
  await page.addInitScript(() => {
    performance.mark("journey-start");
    const markLoginSubmit = () => {
      if (performance.getEntriesByName("login-submit").length === 0) {
        performance.mark("login-submit");
      }
    };

    document.addEventListener(
      "submit",
      markLoginSubmit,
      true,
    );
    document.addEventListener(
      "click",
      (event) => {
        if (!(event.target instanceof Element)) return;

        const submitButton = event.target.closest("button");
        if (
          submitButton?.type === "submit" &&
          /entrar/i.test(submitButton.textContent ?? "")
        ) {
          markLoginSubmit();
        }
      },
      true,
    );

    const metrics = {
      firstContentfulPaintMs: null as number | null,
      largestContentfulPaintMs: null as number | null,
    };
    window.__turboTaskPerformance = metrics;

    if (PerformanceObserver.supportedEntryTypes.includes("paint")) {
      new PerformanceObserver((entries) => {
        const firstContentfulPaint = entries
          .getEntries()
          .find((entry) => entry.name === "first-contentful-paint");
        if (firstContentfulPaint) {
          metrics.firstContentfulPaintMs = firstContentfulPaint.startTime;
        }
      }).observe({ type: "paint", buffered: true });
    }

    if (
      PerformanceObserver.supportedEntryTypes.includes(
        "largest-contentful-paint",
      )
    ) {
      new PerformanceObserver((entries) => {
        const lastEntry = entries.getEntries().at(-1);
        if (lastEntry) {
          metrics.largestContentfulPaintMs = lastEntry.startTime;
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
    }
  });

  const response = await page.goto("/", { waitUntil: "domcontentloaded" });
  expect(response?.ok()).toBeTruthy();

  const loginButton = page.getByRole("button", {
    name: "Entrar",
    exact: true,
  });
  await expect(loginButton).toBeVisible();
  await markPage(page, "login-form-visible");

  const tasksTab = page.getByRole("tab", { name: /tarefas/i });
  console.log(
    "Faça login manualmente na janela do navegador; o teste continuará quando a aba Tarefas aparecer.",
  );
  await expect(
    tasksTab,
    'Login não concluído: entre manualmente e aguarde a aba "Tarefas" aparecer.',
  ).toBeVisible({ timeout: 120_000 });

  await markPage(page, "login-complete");
  const loginWasSubmitted = await page.evaluate(
    () => performance.getEntriesByName("login-submit").length > 0,
  );
  expect(loginWasSubmitted, "Clique em Entrar para iniciar a medição do login.")
    .toBeTruthy();

  const taskTitle = `Performance Playwright ${Date.now()}`;
  await markPage(page, "task-start");
  await tasksTab.click();
  await page
    .getByPlaceholder("Ler, Estudar, Tomar remédios...")
    .fill(taskTitle);
  await page.getByRole("button", { name: "Criar", exact: true }).click();
  await expect(page.getByText(taskTitle)).toBeVisible();
  await markPage(page, "task-complete");

  const ticketTitle = `Performance Playwright ${Date.now()}`;
  await markPage(page, "ticket-start");
  await page.getByRole("tab", { name: /chamados/i }).click();
  await page.getByPlaceholder("Título do problema...").fill(ticketTitle);
  await page
    .getByPlaceholder("Descreva o que está acontecendo detalhadamente...")
    .fill("Chamado de teste de performance automatizado pelo Playwright.");
  await page.getByRole("combobox").first().click();
  await page.getByRole("option", { name: /administração/i }).click();
  await page.getByRole("radio", { name: /alta/i }).click();
  await page.getByRole("button", { name: /gerar chamado/i }).click();
  await expect(page.getByText(ticketTitle)).toBeVisible();
  await markPage(page, "ticket-complete");

  const metrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType("navigation")[0] as
      | PerformanceNavigationTiming
      | undefined;
    const resources = performance.getEntriesByType(
      "resource",
    ) as PerformanceResourceTiming[];
    const round = (value: number | undefined) =>
      value !== undefined && Number.isFinite(value)
        ? Math.round(value * 10) / 10
        : null;
    const duration = (name: string, start: string, end: string) => {
      performance.measure(name, start, end);
      return round(
        performance.getEntriesByName(name, "measure").at(-1)?.duration,
      );
    };

    const collected = window.__turboTaskPerformance;

    return {
      loginPageReadyMs: duration(
        "login-page-ready",
        "journey-start",
        "login-form-visible",
      ),
      loginMs: duration("login", "login-submit", "login-complete"),
      taskCreationMs: duration("task-creation", "task-start", "task-complete"),
      ticketCreationMs: duration(
        "ticket-creation",
        "ticket-start",
        "ticket-complete",
      ),
      totalJourneyMs: duration(
        "total-journey",
        "login-submit",
        "ticket-complete",
      ),
      responseStartMs: round(navigation?.responseStart),
      domContentLoadedMs: round(navigation?.domContentLoadedEventEnd),
      loadEventMs: round(navigation?.loadEventEnd),
      firstContentfulPaintMs: round(
        collected.firstContentfulPaintMs ?? undefined,
      ),
      largestContentfulPaintMs: round(
        collected.largestContentfulPaintMs ?? undefined,
      ),
      resourceCount: resources.length,
      resourceTransferBytes: resources.reduce(
        (total, resource) => total + resource.transferSize,
        0,
      ),
    };
  });

  console.log(
    "TurboTask end-to-end performance:",
    JSON.stringify(metrics, null, 2),
  );
  await testInfo.attach("performance-metrics.json", {
    body: JSON.stringify(metrics, null, 2),
    contentType: "application/json",
  });
});

import { test, expect, type Page } from "@playwright/test";

const APP_URL = "http://localhost:5173";

async function aguardarLoginManual(page: Page) {
  await page.goto(APP_URL);

  const telaDeLogin = page.getByRole("button", { name: "Entrar" });
  if (await telaDeLogin.isVisible()) {
    // Faça o login manualmente no navegador aberto pelo Playwright.
    // Aguarde a tela principal aparecer e clique em "Resume" (F8).
    await page.pause();
  }

  // A aba só existe depois que a autenticação termina e a aplicação identifica o usuário.
  await expect(page.getByRole("tab", { name: /tarefas/i }))
    .toBeVisible()
    .catch(() => {
      throw new Error(
        'Login não concluído: antes de clicar em "Resume", entre na conta e aguarde a tela principal do TurboTask.',
      );
    });
}

async function preencherECriarTarefa(page: Page, tituloTarefa: string) {
  await page.getByRole("tab", { name: /tarefas/i }).click();

  const campoTarefa = page.getByPlaceholder(
    "Ler, Estudar, Tomar remédios...",
  );
  await campoTarefa.fill(tituloTarefa);
  await page.getByRole("button", { name: "Criar", exact: true }).click();

  await expect(page.getByText(tituloTarefa)).toBeVisible();
}

async function preencherEAbrirChamado(
  page: Page,
  chamado: {
    titulo: string;
    descricao: string;
    setor: string;
    prioridade: string;
  },
) {
  await page.getByRole("tab", { name: /chamados/i }).click();

  await page
    .getByPlaceholder("Título do problema...")
    .fill(chamado.titulo);
  await page
    .getByPlaceholder("Descreva o que está acontecendo detalhadamente...")
    .fill(chamado.descricao);

  // Select do Shadcn UI para o setor
  await page.getByRole("combobox").first().click();
  await page
    .getByRole("option", { name: new RegExp(chamado.setor, "i") })
    .click();

  // Radio Group para a prioridade
  await page
    .getByRole("radio", { name: new RegExp(chamado.prioridade, "i") })
    .click();

  await page
    .getByRole("button", { name: /gerar chamado/i })
    .click();

  await expect(page.getByText(chamado.titulo)).toBeVisible();
}

test("login manual e preenchimento automático de tarefa e chamado", async ({
  page,
}) => {
  await aguardarLoginManual(page);

  await preencherECriarTarefa(page, `Tarefa automática ${Date.now()}`);

  await preencherEAbrirChamado(page, {
    titulo: `Chamado automático ${Date.now()}`,
    descricao: "Preenchimento automático via Playwright após login manual.",
    setor: "Administração",
    prioridade: "Alta",
  });
});

import { expect, test } from "@playwright/test";
import { criarInicialTeste, criarMembroTeste, entrar, removerContaTeste, removerIniciaisTeste, type MembroTeste } from "./fixtures/conta-teste";

test.describe.configure({ timeout: 300_000 });

let contas: MembroTeste[] = [];
let iniciaisIds: string[] = [];

test.afterEach(async () => {
  await removerIniciaisTeste(iniciaisIds);
  iniciaisIds = [];
  for (const conta of contas) await removerContaTeste(conta);
  contas = [];
});

test("advogado cadastra inicial, exige protocolo e conclui após anexá-lo", async ({ page }) => {
  const advogada = await criarMembroTeste();
  contas.push(advogada);
  await entrar(page, advogada);
  await page.goto("/iniciais");
  await page.getByRole("button", { name: "Nova inicial" }).click();

  const painel = page.getByRole("dialog");
  await expect(painel).toBeVisible();
  await painel.getByLabel("Cliente").fill("Cliente Inicial E2E");
  await painel.getByLabel("Responsável").selectOption(advogada.id);
  await painel.getByRole("button", { name: "Salvar inicial" }).click();
  await expect(page).toHaveURL(/\/iniciais\/[0-9a-f-]+$/);
  const id = page.url().split("/").at(-1)!;
  iniciaisIds.push(id);
  await expect(page.getByTestId(`iniciais-linha-${id}`)).toContainText("Pendente para ser feita");

  await painel.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("link", { name: "Cliente Inicial E2E" }).click();
  await expect(painel).toBeVisible();
  await painel.getByLabel("Status").selectOption("protocolada");
  await painel.getByRole("button", { name: "Salvar inicial" }).click();
  const mensagem = "Anexe o protocolo antes de marcar a inicial como protocolada.";
  await expect(painel.getByRole("alert")).toContainText(mensagem);

  await painel.getByLabel("Selecionar protocolo").setInputFiles({
    name: "protocolo-inicial.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\n%%EOF"),
  });
  await expect(painel).toContainText("protocolo-inicial.pdf", { timeout: 60_000 });
  await painel.getByRole("button", { name: "Salvar inicial" }).click();
  await expect(page.getByTestId(`iniciais-linha-${id}`)).toContainText("Protocolada");
});

test("advogado vê suas iniciais por padrão e pode consultar todos os responsáveis", async ({ page }) => {
  const pessoa = await criarMembroTeste();
  const colega = await criarMembroTeste();
  contas.push(pessoa, colega);
  iniciaisIds.push(await criarInicialTeste({ cliente: "Cliente da Pessoa", responsavelId: pessoa.id }));
  iniciaisIds.push(await criarInicialTeste({ cliente: "Cliente do Colega", responsavelId: colega.id }));
  await entrar(page, pessoa);
  await page.goto("/iniciais");
  await expect(page.getByRole("link", { name: "Cliente da Pessoa" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Cliente do Colega" })).toHaveCount(0);
  await page.getByLabel("Responsável").selectOption({ label: "Todos" });
  await expect(page.getByRole("link", { name: "Cliente do Colega" })).toBeVisible();
});

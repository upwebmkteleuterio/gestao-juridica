import { expect, test } from "@playwright/test";
import { criarMembroTeste, entrar, removerContaTeste, removerIniciaisTeste, type MembroTeste } from "./fixtures/conta-teste";

test.describe.configure({ timeout: 180_000 });

let conta: MembroTeste | null = null;
let iniciaisIds: string[] = [];

test.afterEach(async () => {
  await removerIniciaisTeste(iniciaisIds);
  iniciaisIds = [];
  await removerContaTeste(conta);
  conta = null;
});

test("advogado escolhe, mantém e limpa a cor de uma inicial", async ({ page }) => {
  conta = await criarMembroTeste();
  await entrar(page, conta);
  await page.goto("/iniciais");
  await page.getByRole("button", { name: "Nova inicial" }).click();

  const painel = page.getByRole("dialog");
  await expect(painel).toBeVisible();
  await painel.getByLabel("Cliente").fill("Inicial com cor E2E");
  await painel.getByLabel("Responsável").selectOption(conta.id);
  await painel.getByRole("button", { name: "Cor azul" }).click();
  await expect(painel.getByRole("button", { name: "Cor azul" })).toHaveAttribute("aria-pressed", "true");
  await painel.getByRole("button", { name: "Salvar inicial" }).click();

  await expect(page).toHaveURL(/\/iniciais\/[0-9a-f-]+$/);
  const id = page.url().split("/").at(-1)!;
  iniciaisIds.push(id);
  const ponto = page.getByTestId(`iniciais-cor-${id}`);
  await expect(ponto).toHaveAttribute("data-cor", "azul");

  await page.reload();
  await expect(page.getByTestId(`iniciais-cor-${id}`)).toHaveAttribute("data-cor", "azul");
  await painel.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("link", { name: "Inicial com cor E2E" }).click();
  await expect(painel).toBeVisible();
  await painel.getByRole("button", { name: "Limpar cor" }).click();
  await painel.getByRole("button", { name: "Salvar inicial" }).click();
  await expect(page.getByTestId(`iniciais-linha-${id}`)).toBeVisible();
  await expect(page.getByTestId(`iniciais-cor-${id}`)).toHaveCount(0);
});

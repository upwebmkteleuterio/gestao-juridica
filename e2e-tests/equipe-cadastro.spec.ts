import { expect, test } from "@playwright/test";
import {
  criarAdminTeste,
  entrar,
  removerContaPorEmail,
  removerContaTeste,
  type ContaTeste,
} from "./fixtures/conta-teste";

// O provisionamento do usuário de teste e o cadastro via Edge Function demoram.
test.describe.configure({ timeout: 120_000 });

let admin: ContaTeste | null = null;
let emailMembro = "";

test.beforeEach(async ({ page }) => {
  admin = await criarAdminTeste("Admin Cadastro E2E");
  await entrar(page, admin);
});

test.afterEach(async () => {
  if (emailMembro) await removerContaPorEmail(emailMembro);
  emailMembro = "";
  await removerContaTeste(admin);
  admin = null;
});

test("admin cadastra advogado informando o sexo e o valor permanece na edição", async ({
  page,
}) => {
  emailMembro = `membro-${Date.now().toString(36)}@magalhaesgomes.adv.br`;
  const oab = String(Math.floor(100000 + Math.random() * 900000));

  await page.goto("/equipe");
  await page.getByRole("button", { name: /Cadastrar novo advogado/ }).click();

  await page.locator("#advogado-nome").fill("Marina Cadastro E2E");
  await page.locator("#advogado-email").fill(emailMembro);
  await page.locator("#advogado-oab-numero").fill(oab);
  await page.locator("#advogado-oab-uf").selectOption("SP");
  await page.locator("#advogado-sexo").selectOption("F");
  await page.locator("#advogado-senha").fill("Teste!2026Aa1");
  await page.getByRole("button", { name: /Salvar dados do advogado/ }).click();

  await expect(page.getByText("Advogado cadastrado na equipe.")).toBeVisible();

  // Reabre a ficha do profissional recém-cadastrado: o sexo informado no
  // cadastro precisa voltar preenchido, vindo do banco.
  const cartao = page
    .locator('[data-testid^="equipe-advogado-"]')
    .filter({ hasText: "Marina Cadastro E2E" });
  await expect(cartao).toBeVisible();
  await cartao.getByRole("button", { name: /Editar advogado/ }).click();

  await expect(page.locator("#advogado-sexo")).toHaveValue("F");
});

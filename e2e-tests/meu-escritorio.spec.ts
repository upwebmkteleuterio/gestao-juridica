import { expect, test } from "@playwright/test";
import {
  criarAdminTeste,
  criarMembroTeste,
  criarTarefaTeste,
  entrar,
  gerarNumeroCnj,
  limparProcessoPorNumero,
  removerContaTeste,
  type ContaTeste,
  type MembroTeste,
} from "./fixtures/conta-teste";

test.describe.configure({ timeout: 180_000 });

/** Cliques com prazo: um travamento falha com erro preciso em vez de consumir todo o teste. */
const TEMPO_ACAO = 15_000;

let admin: ContaTeste | null = null;
let advogado: MembroTeste | null = null;
let numeroTarefa = "";

test.beforeEach(async ({ page }) => {
  admin = await criarAdminTeste("Admin Sala E2E");
  advogado = await criarMembroTeste({ ativoDistribuicao: true });
  numeroTarefa = gerarNumeroCnj();
  await criarTarefaTeste({ numero: numeroTarefa, advogadoId: advogado.id });
  await entrar(page, admin);
});

test.afterEach(async () => {
  if (numeroTarefa) await limparProcessoPorNumero(numeroTarefa);
  await removerContaTeste(advogado);
  await removerContaTeste(admin);
  admin = null;
  advogado = null;
  numeroTarefa = "";
});

test("admin acompanha a carga da equipe e abre o painel pela sala e pela lista", async ({ page }) => {
  if (!advogado) throw new Error("O advogado de teste não foi provisionado.");
  const nome = advogado.nome.split(" ")[0];

  await page.goto("/meu-escritorio");

  await expect(page.getByRole("heading", { name: "Meu escritório" })).toBeVisible();
  await expect(page.getByTestId("sala-canvas")).toBeVisible();
  await expect(page.locator('[data-testid="sala-canvas"] canvas')).toBeVisible();

  const cartao = page.getByTestId(`sala-card-${advogado.id}`);
  await expect(cartao).toBeVisible();
  await expect(cartao).toContainText(nome);
  await expect(cartao).toContainText("1 em aberto");

  await page.getByRole("button", { name: "Lista" }).click({ timeout: TEMPO_ACAO });
  const linha = page.getByTestId(`sala-linha-${advogado.id}`);
  await expect(linha).toBeVisible();
  await expect(linha.getByRole("cell").nth(1)).toHaveText("1");
  await linha.getByRole("cell").first().click({ timeout: TEMPO_ACAO });

  const painel = page.getByTestId("painel-advogado-sala");
  await expect(painel).toBeVisible();
  await expect(painel.getByRole("button", { name: "Abrir a esteira deste advogado" })).toBeVisible();
  await expect(painel.getByRole("button", { name: "Ver ficha na Equipe" })).toBeVisible();
  await page.getByRole("button", { name: "Fechar painel" }).click({ timeout: TEMPO_ACAO });

  const rotuloSemana = page.getByText(/Semana de \d{2}\/\d{2}\/\d{4} a \d{2}\/\d{2}\/\d{4}/);
  const semanaOriginal = (await rotuloSemana.textContent()) ?? "";
  await page.getByRole("button", { name: "Semana anterior" }).click({ timeout: TEMPO_ACAO });
  await expect(rotuloSemana).not.toHaveText(semanaOriginal);
});

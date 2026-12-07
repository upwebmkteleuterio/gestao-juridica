import { expect, test } from "@playwright/test";
import {
  criarAdminTeste,
  criarIntimacaoTeste,
  entrar,
  gerarNumeroCnj,
  mascararCnj,
  removerContaTeste,
  removerIntimacao,
  type ContaTeste,
} from "./fixtures/conta-teste";

/**
 * Publicação distribuída (em fila, com responsável) e sem tarefa na esteira:
 * é exatamente a situação que a tela temporária precisa mostrar.
 */
let conta: ContaTeste;
let intimacaoId: string;
let numero: string;

test.beforeEach(async ({ page }) => {
  conta = await criarAdminTeste();
  await entrar(page, conta);

  numero = gerarNumeroCnj();
  intimacaoId = await criarIntimacaoTeste({
    numero,
    advogadoId: conta.id,
    status: "fila",
    origem: "djen",
    dataDisponibilizacao: new Date().toISOString().slice(0, 10),
  });
});

test.afterEach(async () => {
  await removerIntimacao(intimacaoId);
  await removerContaTeste(conta);
});

test("lista a publicação distribuída sem tarefa e baixa em Excel e PDF", async ({ page }) => {
  await page.goto("/pendencias");

  await expect(page.getByRole("heading", { name: "Pendências sem tarefa" })).toBeVisible();

  const tabela = page.getByRole("table", { name: "Publicações sem tarefa na esteira" });
  for (const coluna of [
    "Processo",
    "Data da publicação",
    "Tipo do documento",
    "Tribunal / órgão",
    "Responsável",
    "Prazo extraído",
    "Trecho do teor",
  ]) {
    await expect(tabela.getByRole("columnheader", { name: coluna })).toBeVisible();
  }

  // A publicação criada aparece na lista, já formatada como o app exibe o CNJ.
  await expect(tabela.getByRole("cell", { name: mascararCnj(numero) })).toBeVisible();

  const [excel] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Baixar Excel" }).click(),
  ]);
  expect(excel.suggestedFilename()).toMatch(/^pendencias-sem-tarefa-\d{4}-\d{2}-\d{2}\.csv$/);

  const [pdf] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Baixar PDF" }).click(),
  ]);
  expect(pdf.suggestedFilename()).toMatch(/^pendencias-sem-tarefa-\d{4}-\d{2}-\d{2}\.pdf$/);
});

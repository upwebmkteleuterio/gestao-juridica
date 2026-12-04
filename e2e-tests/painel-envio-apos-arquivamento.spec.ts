import { expect, test } from "@playwright/test";
import {
  criarAdminTeste,
  criarIntimacaoTeste,
  criarMembroTeste,
  criarTarefaTeste,
  entrar,
  gerarNumeroCnj,
  limparProcessoPorNumero,
  mascararCnj,
  removerContaTeste,
  removerIntimacao,
  type ContaTeste,
  type MembroTeste,
} from "./fixtures/conta-teste";

// O provisionamento de dois usuários de teste e o login podem ser lentos.
test.describe.configure({ timeout: 180_000 });

let conta: ContaTeste;
let membro: MembroTeste;
let numero: string;
let intimacaoId: string;

test.beforeEach(async ({ page }) => {
  conta = await criarAdminTeste();
  membro = await criarMembroTeste({ ativoDistribuicao: true });
  numero = gerarNumeroCnj();
  intimacaoId = await criarIntimacaoTeste({
    numero,
    status: "triagem",
    observacoes: "Devolvida ao painel",
  });
  // Cenário da devolução: a publicação voltou para a triagem e a tarefa que já
  // havia começado ficou arquivada, ainda apontando para o mesmo processo.
  await criarTarefaTeste({
    numero,
    advogadoId: membro.id,
    etapa: "redacao",
    tipoPeca: "Peça arquivada E2E",
    intimacaoId,
    arquivado: true,
  });
  await entrar(page, conta);
});

test.afterEach(async () => {
  await removerIntimacao(intimacaoId);
  await limparProcessoPorNumero(numero);
  await removerContaTeste(membro);
  await removerContaTeste(conta);
});

test("reenviar para a esteira gera tarefa nova quando a anterior está arquivada", async ({
  page,
}) => {
  await page.goto(`/painel/publicacao/${intimacaoId}`);
  const painel = page.getByRole("dialog");
  await expect(painel).toBeVisible();

  await painel.locator("#painel-responsavel").selectOption(membro.id);
  await painel
    .getByRole("button", { name: "Salvar alterações e enviar para esteira" })
    .click();
  await expect(page.getByText(/enviada para a esteira/)).toBeVisible();

  // A publicação precisa reaparecer no quadro: a tarefa arquivada não serve.
  await page.goto("/esteira");
  await expect(
    page.locator("div[data-card]").filter({ hasText: mascararCnj(numero) }),
  ).toHaveCount(1);
});

import { expect, test } from "@playwright/test";
import {
  criarAdminTeste,
  criarIntimacaoTeste,
  criarMembroTeste,
  criarTarefaTeste,
  entrar,
  gerarNumeroCnj,
  limparMarcoZero,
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
let segundaIntimacaoId: string | null = null;
let segundoNumero = "";
let numeroTarefaSemPublicacao = "";
let marcoZeroLimpo = false;

test.beforeEach(async ({ page }) => {
  conta = await criarAdminTeste();
  membro = await criarMembroTeste({ ativoDistribuicao: true });
  numero = gerarNumeroCnj();
  intimacaoId = await criarIntimacaoTeste({
    numero,
    advogadoId: membro.id,
    status: "fila",
    observacoes: "Aguardando protocolo",
  });
  await criarTarefaTeste({
    numero,
    advogadoId: membro.id,
    etapa: "fila",
    intimacaoId,
  });
  await entrar(page, conta);
});

test.afterEach(async () => {
  await removerIntimacao(intimacaoId);
  if (segundaIntimacaoId) await removerIntimacao(segundaIntimacaoId);
  if (numeroTarefaSemPublicacao) await limparProcessoPorNumero(numeroTarefaSemPublicacao);
  if (marcoZeroLimpo) await limparMarcoZero();
  await removerContaTeste(membro);
  await removerContaTeste(conta);
  segundaIntimacaoId = null;
  segundoNumero = "";
  numeroTarefaSemPublicacao = "";
  marcoZeroLimpo = false;
});

test("a equipe mostra Gabriel e permite devolver a carga de um advogado", async ({
  page,
}) => {
  await page.goto("/equipe");

  // Gabriel permanece visível na equipe, mesmo fora da distribuição automática.
  await expect(
    page.getByRole("heading", { name: "Gabriel Magalhães" }),
  ).toBeVisible();

  // O advogado de teste aparece com a carga e o botão de devolução.
  // O botão é escopado ao card dele: outros membros podem ter a mesma carga.
  await page
    .getByTestId(`equipe-advogado-${membro.id}`)
    .getByRole("button", { name: "Devolver 1 ao painel" })
    .click();

  const confirmacao = page.getByRole("dialog", {
    name: "Devolver as intimações ao painel de gestor?",
  });
  await expect(confirmacao).toBeVisible();
  await confirmacao.getByRole("button", { name: "Devolver ao painel" }).click();

  await expect(
    page.getByText(/publica(ção|ções) devolvida(s)?/),
  ).toBeVisible();
});

test("devolver arquiva trabalho iniciado e permite redistribuir a publicação", async ({
  page,
}) => {
  segundoNumero = gerarNumeroCnj();
  segundaIntimacaoId = await criarIntimacaoTeste({
    numero: segundoNumero,
    advogadoId: membro.id,
    status: "fila",
    observacoes: "Aguardando protocolo",
  });
  await criarTarefaTeste({
    numero: segundoNumero,
    advogadoId: membro.id,
    etapa: "redacao",
    tipoPeca: "Peça em andamento E2E",
    intimacaoId: segundaIntimacaoId,
  });

  await page.goto("/equipe");
  await page
    .getByTestId(`equipe-advogado-${membro.id}`)
    .getByRole("button", { name: "Devolver 2 ao painel" })
    .click();

  const confirmacao = page.getByRole("dialog", {
    name: "Devolver as intimações ao painel de gestor?",
  });
  await expect(confirmacao).toBeVisible();
  await confirmacao.getByRole("button", { name: "Devolver ao painel" }).click();
  await expect(
    page.getByText(/publicações devolvidas à triagem.*tarefa em andamento foi arquivada/),
  ).toBeVisible();

  // A carga do advogado precisa zerar: o trabalho arquivado não conta em aberto.
  await expect(
    page
      .getByTestId(`equipe-advogado-${membro.id}`)
      .getByRole("button", { name: /Devolver .* ao painel/ }),
  ).toHaveCount(0);

  await page.goto("/esteira");
  await expect(
    page.getByRole("button", { name: /Abrir tarefa Peça em andamento E2E/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Arquivados" }).click();
  const tarefaArquivada = page.locator("li").filter({ hasText: "Peça em andamento E2E" });
  await expect(tarefaArquivada.getByText("Peça em andamento E2E", { exact: true })).toBeVisible();
  await expect(tarefaArquivada.getByRole("button", { name: "Restaurar" })).toBeVisible();

  // A publicação devolvida continua disponível na triagem para uma nova distribuição.
  await limparMarcoZero();
  marcoZeroLimpo = true;
  await page.goto("/painel");
  await page.locator("#filtro-busca").fill(segundoNumero);
  const tabela = page.getByRole("table", {
    name: "Intimações capturadas do DJEN",
  });
  await tabela.getByLabel(`Selecionar ${mascararCnj(segundoNumero)}`).check();
  await page.getByRole("button", { name: /Distribuir selecionadas/ }).click();

  const modalDistribuicao = page.getByRole("dialog", {
    name: "Distribuição automática de intimações",
  });
  await expect(modalDistribuicao).toBeVisible();
  await modalDistribuicao
    .getByRole("button", { name: "Confirmar distribuição" })
    .click();
  await expect(modalDistribuicao).toBeHidden();

  await page.goto("/esteira");
  await expect(
    page.locator("div[data-card]").filter({ hasText: mascararCnj(segundoNumero) }),
  ).toHaveCount(1);
});

test("devolver arquiva tarefa sem publicação vinculada e zera a carga", async ({
  page,
}) => {
  do {
    numeroTarefaSemPublicacao = gerarNumeroCnj();
  } while (numeroTarefaSemPublicacao === numero || numeroTarefaSemPublicacao === segundoNumero);
  await criarTarefaTeste({
    numero: numeroTarefaSemPublicacao,
    advogadoId: membro.id,
    etapa: "redacao",
    tipoPeca: "Peça sem publicação E2E",
    intimacaoId: null,
  });

  await page.goto("/equipe");
  await page
    .getByTestId(`equipe-advogado-${membro.id}`)
    .getByRole("button", { name: "Devolver 2 ao painel" })
    .click();

  const confirmacao = page.getByRole("dialog", {
    name: "Devolver as intimações ao painel de gestor?",
  });
  await expect(confirmacao).toBeVisible();
  await confirmacao.getByRole("button", { name: "Devolver ao painel" }).click();
  await expect(
    page.getByText(/publicação devolvida à triagem.*1 tarefa em andamento foi arquivada/),
  ).toBeVisible();

  await expect(
    page
      .getByTestId(`equipe-advogado-${membro.id}`)
      .getByRole("button", { name: /Devolver .* ao painel/ }),
  ).toHaveCount(0);

  await page.goto("/esteira");
  await expect(
    page.locator("div[data-card]").filter({
      hasText: mascararCnj(numeroTarefaSemPublicacao),
    }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Arquivados" }).click();
  const tarefaArquivada = page
    .locator("li")
    .filter({ hasText: "Peça sem publicação E2E" });
  await expect(
    tarefaArquivada.getByText("Peça sem publicação E2E", { exact: true }),
  ).toBeVisible();
  await expect(
    tarefaArquivada.getByRole("button", { name: "Restaurar" }),
  ).toBeVisible();
});

import { expect, test } from "@playwright/test";
import {
  concluirTarefaTeste,
  criarAdminTeste,
  criarInicialProtocoladaTeste,
  criarMembroTeste,
  criarTarefaTeste,
  entrar,
  gerarNumeroCnj,
  limparProcessoPorNumero,
  removerContaTeste,
  removerIniciaisTeste,
  type ContaTeste,
  type MembroTeste,
} from "./fixtures/conta-teste";

// O provisionamento dos usuários de teste e o login podem ser lentos.
test.describe.configure({ timeout: 300_000 });

let admin: ContaTeste | null = null;
let membro: MembroTeste | null = null;
let numero: string | null = null;
let iniciaisIds: string[] = [];

test.afterEach(async () => {
  if (numero) await limparProcessoPorNumero(numero);
  await removerIniciaisTeste(iniciaisIds);
  iniciaisIds = [];
  await removerContaTeste(admin);
  await removerContaTeste(membro);
  admin = null;
  membro = null;
  numero = null;
});

test("gestor consulta a produção semanal e baixa a planilha", async ({ page }) => {
  // O arquivo é gerado no navegador (blob): guardamos o conteúdo em vez de
  // depender do evento de download do navegador, que não é confiável aqui.
  await page.addInitScript(() => {
    const criarOriginal = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob: Blob) => {
      (window as unknown as { __csvCapturado?: Promise<string> }).__csvCapturado = blob.text();
      return criarOriginal(blob);
    };
  });

  admin = await criarAdminTeste("Gestor Relatorio");
  numero = gerarNumeroCnj();
  const tarefaId = await criarTarefaTeste({ numero, advogadoId: admin.id });
  await concluirTarefaTeste(tarefaId);
  iniciaisIds.push(await criarInicialProtocoladaTeste({ cliente: "Cliente Relatorio Inicial", responsavelId: admin.id }));
  await entrar(page, admin);
  await page.goto("/relatorios");

  // A semana aparece e a produção do processo de teste entra na contagem.
  await expect(page.getByText(/^Semana de \d{2}\/\d{2}\/\d{4} a \d{2}\/\d{2}\/\d{4}$/)).toBeVisible();
  const linha = page.getByTestId(`relatorio-linha-${admin.id}`);
  await expect(linha).toBeVisible();
  await expect(linha.getByRole("cell").nth(1)).toHaveText("1");
  await expect(linha.getByRole("cell").nth(2)).toHaveText("1");
  await expect(linha.getByRole("cell").nth(3)).toHaveText("2");

  // A planilha sai no mesmo recorte da tela, com as colunas do relatório.
  await page.getByRole("button", { name: "Baixar planilha" }).click();
  const csv = (await page.evaluate(
    () => (window as unknown as { __csvCapturado?: Promise<string> }).__csvCapturado,
  )) ?? "";
  expect(csv).toContain("Protocolados na semana");
  expect(csv).toContain("Iniciais na semana");
  expect(csv).toContain("Gestor Relatorio");

  // O resumo da semana abre em modal e pode ser copiado para enviar a alguém.
  await page.getByRole("button", { name: "Copiar resumo da equipe" }).click();
  const resumoEquipe = page.getByRole("dialog");
  await expect(resumoEquipe.getByTestId("resumo-producao-texto")).toContainText("Gestor Relatorio");
  // A confirmação só aparece quando a área de transferência aceita o texto.
  await resumoEquipe.getByRole("button", { name: "Copiar" }).click();
  await expect(page.getByText("Resumo copiado. Cole onde precisar.")).toBeVisible();
  await resumoEquipe.getByRole("button", { name: "Fechar" }).click();
  await expect(resumoEquipe).toBeHidden();

  // E o resumo individual, a partir da linha do advogado.
  await linha.getByRole("button", { name: "Abrir resumo de Gestor Relatorio" }).click();
  const resumoIndividual = page.getByRole("dialog");
  await expect(resumoIndividual.getByTestId("resumo-producao-texto")).toContainText("Prazos protocolados: 1");
  await expect(resumoIndividual.getByTestId("resumo-producao-texto")).toContainText("Total entregue: 2");
});

test("advogado não vê relatórios e é redirecionado ao painel", async ({ page }) => {
  membro = await criarMembroTeste();
  await entrar(page, membro);

  await expect(page.getByRole("link", { name: "Relatórios" })).toHaveCount(0);
  await page.goto("/relatorios");
  await expect(page).toHaveURL(/\/painel$/);
});

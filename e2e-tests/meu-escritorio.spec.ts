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
  // A sala só aparece depois da consulta da semana e do chunk 3D: mais lento
  // que o padrão de 5s do Playwright.
  await expect(page.getByTestId("sala-canvas")).toBeVisible({ timeout: TEMPO_ACAO });

  /* A cena exige WebGL. Em ambientes sem aceleração de hardware (CI/headless) o
     app mostra o aviso de fallback — o que não pode acontecer é a sala abrir
     vazia. O fluxo abaixo vale nos dois casos. */
  const cena = page.locator('[data-testid="sala-canvas"] canvas');
  const avisoSem3D = page.getByRole("button", { name: "Ver como lista" });
  await expect(cena.or(avisoSem3D)).toBeVisible({ timeout: TEMPO_ACAO });

  if (await cena.isVisible()) {
    const cartao = page.getByTestId(`sala-card-${advogado.id}`);
    await expect(cartao).toBeVisible();
    await expect(cartao).toContainText(nome);
    await expect(cartao).toContainText("1 em aberto");
    await cartao.click({ timeout: TEMPO_ACAO });
    const resumo = page.getByTestId("resumo-producao-texto");
    await expect(resumo).toBeVisible();
    await expect(resumo).toContainText(advogado.nome);
    await expect(page.getByRole("button", { name: "Copiar" })).toBeVisible();
    await page.getByRole("button", { name: "Fechar" }).click({ timeout: TEMPO_ACAO });
  } else {
    test.info().annotations.push({
      type: "ambiente",
      description:
        "Sem WebGL neste ambiente: a cena 3D não pôde ser exercitada.",
    });
  }

  /* A ordem é escolhida na barra da sala 3D, ao lado de "Andar", e vale também
     para a lista: confira a primeira linha em A-Z, mude a ordem na sala e
     volte para conferir a lista. `exact` evita casar com "Ver como lista". */
  await page
    .getByRole("button", { name: "Lista", exact: true })
    .click({ timeout: TEMPO_ACAO });
  const primeiraCelula = page.locator("tbody tr").first().getByRole("cell").first();
  const primeiraAZ = (await primeiraCelula.textContent()) ?? "";
  await page
    .getByRole("button", { name: "Sala 3D", exact: true })
    .click({ timeout: TEMPO_ACAO });
  await page.locator("#sala-ordem").selectOption("za");
  await page
    .getByRole("button", { name: "Lista", exact: true })
    .click({ timeout: TEMPO_ACAO });
  await expect(primeiraCelula).not.toHaveText(primeiraAZ);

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

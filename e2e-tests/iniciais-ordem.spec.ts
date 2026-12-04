import { expect, test } from "@playwright/test";
import { criarInicialTeste, criarMembroTeste, entrar, removerContaTeste, removerIniciaisTeste, type MembroTeste } from "./fixtures/conta-teste";

test.describe.configure({ timeout: 180_000 });

let conta: MembroTeste | null = null;
let iniciaisIds: string[] = [];

test.afterEach(async () => {
  await removerIniciaisTeste(iniciaisIds);
  iniciaisIds = [];
  await removerContaTeste(conta);
  conta = null;
});

async function idsNaOrdem(page: import("@playwright/test").Page): Promise<string[]> {
  return page.locator('[data-testid^="iniciais-linha-"]').evaluateAll((linhas) => linhas.map((linha) => linha.getAttribute("data-testid")!.replace("iniciais-linha-", "")));
}

test("advogado reordena iniciais e a ordem persiste após recarregar", async ({ page }) => {
  conta = await criarMembroTeste();
  iniciaisIds = await Promise.all([
    criarInicialTeste({ cliente: "Inicial Ordem A", responsavelId: conta.id }),
    criarInicialTeste({ cliente: "Inicial Ordem B", responsavelId: conta.id }),
    criarInicialTeste({ cliente: "Inicial Ordem C", responsavelId: conta.id }),
  ]);
  await entrar(page, conta);
  await page.goto("/iniciais");
  const linhas = page.locator('[data-testid^="iniciais-linha-"]');
  await expect(linhas).toHaveCount(3);

  const ordemAtual = await idsNaOrdem(page);
  const primeira = ordemAtual[0];
  const terceira = ordemAtual[2];
  await page.getByTestId(`iniciais-arrastar-${terceira}`).dragTo(page.getByTestId(`iniciais-linha-${primeira}`));
  try {
    await expect.poll(async () => (await idsNaOrdem(page))[0], { timeout: 30_000 }).toBe(terceira);
    console.info("Reordenação verificada pelo caminho dragTo do Playwright.");
  } catch {
    await page.evaluate(({ origemId, destinoId }) => {
      const origem = document.querySelector(`[data-testid="iniciais-arrastar-${origemId}"]`);
      const destino = document.querySelector(`[data-testid="iniciais-linha-${destinoId}"]`);
      if (!origem || !destino) throw new Error("Não foi possível localizar a origem ou o destino do arraste.");
      const dataTransfer = new DataTransfer();
      dataTransfer.setData("text/plain", origemId);
      origem.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer }));
      destino.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, dataTransfer }));
      destino.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
    }, { origemId: terceira, destinoId: primeira });
    await expect.poll(async () => (await idsNaOrdem(page))[0], { timeout: 30_000 }).toBe(terceira);
    console.info("Reordenação verificada pelo disparo de dragstart, dragover e drop com DataTransfer.");
  }

  await page.reload();
  await expect.poll(async () => (await idsNaOrdem(page))[0], { timeout: 30_000 }).toBe(terceira);
});

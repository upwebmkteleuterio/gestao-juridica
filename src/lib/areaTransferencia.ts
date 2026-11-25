/**
 * Cópia para a área de transferência.
 *
 * A API moderna (`navigator.clipboard`) é bloqueada em contextos que a prévia
 * do app usa (iframe sem permissão de clipboard e origem não segura). Por isso
 * há a alternativa por seleção, que funciona nesses casos.
 */
export async function copiarTexto(texto: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    /* sem permissão de clipboard — segue para a alternativa */
  }
  return copiarPorSelecao(texto);
}

function copiarPorSelecao(texto: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = texto;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    const selecao = document.getSelection();
    const intervalo = document.createRange();
    intervalo.selectNodeContents(area);
    selecao?.removeAllRanges();
    selecao?.addRange(intervalo);
    area.select();
    const copiado = document.execCommand("copy");
    area.remove();
    selecao?.removeAllRanges();
    return copiado;
  } catch {
    return false;
  }
}

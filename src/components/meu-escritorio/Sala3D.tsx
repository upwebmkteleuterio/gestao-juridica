import { Canvas, useThree } from "@react-three/fiber";
import { Component, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Button, FormField, Select } from "@/components/kit";
import { useUiStore } from "@/store";
import type { AdvogadoDaSala, OrdemSala, QualidadeSala } from "@/types";

/* ---------------------------------------------------------------------------
 * Cena transposta do protótipo aprovado (docs/referencias/sala-original.js).
 * Medidas, materiais, luzes, figuras, móveis e câmera são os do protótipo —
 * a única diferença é que os números vêm do banco em vez de dados de exemplo.
 * ------------------------------------------------------------------------- */

const CATEGORIAS = ["Em aberto", "Entregues na semana", "Entregues na semana anterior"];
const CORES = [0x719ab6, 0xd7ab52, 0x9d98b4];
const BRANCO = 0xf9faf8;
const MARINHO = 0x20354c;
const MADEIRA = [0xdcbf95, 0xe4cba8, 0xdac09c, 0xe1c6a1];
const FUNDO = 0xf3f2ef;
const ALTURA_ANDAR = 3.9;
const MESAS_POR_ANDAR = 5;
const ESPACO_MESA = 4.5; // Espaçamento entre as cinco estações.
const LARGURA_SALA = 24; // Piso dimensionado para cinco mesas com folga lateral.
const CAMERA_INICIAL = { azimute: 0.32, elevacao: 0.34, zoom: 1 };

type DetalheFigura = "alta" | "normal";

interface NivelQualidade {
  antialias: boolean;
  dpr: [number, number];
  sombras: boolean;
  detalhe: DetalheFigura;
}

/* Antialias reduz o serrilhado das figuras, estantes e caixilhos. Como pode
   falhar em máquinas sem aceleração, a qualidade máxima é tentada primeiro e
   reduzida automaticamente quando necessário. */
const NIVEIS_QUALIDADE: NivelQualidade[] = [
  { antialias: true, dpr: [1, 2], sombras: true, detalhe: "alta" },
  { antialias: false, dpr: [1, 2], sombras: true, detalhe: "normal" },
  { antialias: false, dpr: [1, 1], sombras: false, detalhe: "normal" },
];

const INDICE_MANUAL: Record<Exclude<QualidadeSala, "auto">, number> = { maxima: 0, normal: 1, baixa: 2 };
const ROTULOS_QUALIDADE = ["Máxima", "Normal", "Baixa"];

function detectarNivelInicial(): number {
  let gl: WebGL2RenderingContext | WebGLRenderingContext | null = null;
  let nivel = NIVEIS_QUALIDADE.length - 1;
  try {
    const canvas = document.createElement("canvas");
    gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (gl) {
      const extensao = gl.getExtension("WEBGL_debug_renderer_info");
      const renderizador = extensao
        ? gl.getParameter(extensao.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER);
      const semAceleracao = /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(String(renderizador));
      nivel = semAceleracao ? NIVEIS_QUALIDADE.length - 1 : 0;
    }
  } catch {
    nivel = NIVEIS_QUALIDADE.length - 1;
  }

  try {
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    /* Devolver o contexto de teste é higiene — não muda a escolha do nível. */
  }
  return nivel;
}

function nivelParaEscolha(escolha: QualidadeSala): number {
  return escolha === "auto" ? detectarNivelInicial() : INDICE_MANUAL[escolha];
}

interface Sala3DProps {
  advogados: AdvogadoDaSala[];
  selecionadoId: string | null;
  onSelecionar: (advogado: AdvogadoDaSala) => void;
  /** Ordem de exibição dos advogados; a mesma escolha vale para a lista da página. */
  ordem: OrdemSala;
  onOrdemChange: (ordem: OrdemSala) => void;
  /** Chamado quando o navegador não consegue abrir a cena 3D. */
  onFalha: () => void;
}

interface Controles {
  azimute: number;
  elevacao: number;
  zoom: number;
}

interface PontoPessoa {
  advogado: AdvogadoDaSala;
  grupo: THREE.Group;
  andar: number;
}

interface CenaConstruida {
  raiz: THREE.Group;
  alvos: THREE.Object3D[];
  pessoas: PontoPessoa[];
  andares: THREE.Group[];
}

function AvisoSem3D({ onFalha }: { onFalha: () => void }) {
  return <div className="flex h-full flex-col items-center justify-center gap-3 px-8 text-center">
    <p className="text-xs text-muted-foreground">Não foi possível abrir a sala em 3D neste navegador. Se a aceleração de hardware estiver desativada, ative-a e recarregue a página.</p>
    <Button size="sm" variant="secondary" onClick={onFalha}>Ver como lista</Button>
  </div>;
}

/** Falha ao criar o contexto WebGL não pode derrubar a tela. */
class LimiteDaSala extends Component<{ children: ReactNode; onFalha: () => void }, { falhou: boolean }> {
  state = { falhou: false };

  static getDerivedStateFromError() {
    return { falhou: true };
  }

  componentDidCatch() {
    this.props.onFalha();
  }

  render() {
    if (this.state.falhou) return <AvisoSem3D onFalha={this.props.onFalha} />;
    return this.props.children;
  }
}

/* ------------------------------- construção ------------------------------- */

function descartar(raiz: THREE.Object3D) {
  raiz.traverse((no) => {
    const malha = no as THREE.Mesh;
    malha.geometry?.dispose();
    const materiais = Array.isArray(malha.material) ? malha.material : malha.material ? [malha.material] : [];
    for (const material of materiais) {
      (material as THREE.MeshStandardMaterial).map?.dispose();
      material.dispose();
    }
  });
}

function textoEmCanvas(texto: string, largura: number, altura: number, fonte: string, corTexto: string, corFundo: string) {
  const canvas = document.createElement("canvas");
  canvas.width = largura;
  canvas.height = altura;
  const contexto = canvas.getContext("2d");
  if (contexto) {
    contexto.fillStyle = corFundo;
    contexto.fillRect(0, 0, largura, altura);
    contexto.fillStyle = corTexto;
    contexto.font = fonte;
    contexto.textAlign = "center";
    contexto.fillText(texto, largura / 2, altura * 0.71);
  }
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

function construirSala(advogados: AdvogadoDaSala[], detalhe: DetalheFigura): CenaConstruida {
  const raiz = new THREE.Group();
  const alvos: THREE.Object3D[] = [];
  const pessoas: PontoPessoa[] = [];
  const andares: THREE.Group[] = [];
  const segmentosFigura = detalhe === "alta" ? [32, 20] : [18, 12];
  const segmentosMecha = detalhe === "alta" ? [24, 16] : [14, 10];

  const materiais = new Map<number, THREE.MeshStandardMaterial>();
  const tinta = (cor: number) => {
    if (!materiais.has(cor)) materiais.set(cor, new THREE.MeshStandardMaterial({ color: cor, flatShading: false }));
    return materiais.get(cor) as THREE.MeshStandardMaterial;
  };
  const objeto = (p: THREE.Object3D, geo: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
    const malha = new THREE.Mesh(geo, material);
    malha.position.set(x, y, z);
    p.add(malha);
    malha.castShadow = true;
    malha.receiveShadow = true;
    return malha;
  };
  const caixa = (p: THREE.Object3D, x: number, y: number, z: number, w: number, h: number, d: number, cor: number) =>
    objeto(p, new THREE.BoxGeometry(w, h, d), tinta(cor), x, y, z);
  const placa = (p: THREE.Object3D, texto: string, x: number, y: number, z: number, w: number) => {
    const textura = textoEmCanvas(texto, 512, 96, "500 54px Arial", "#fff", "#20354c");
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura }));
    sprite.position.set(x, y, z);
    sprite.scale.set(w, (w * 96) / 512, 1);
    p.add(sprite);
  };

  const vidroJanela = new THREE.MeshStandardMaterial({ color: 0xd6e5eb, transparent: true, opacity: 0.19 });
  const janela = (p: THREE.Object3D) => {
    caixa(p, 0, 0.39, -2.17, LARGURA_SALA, 0.78, 0.13, BRANCO);
    for (const lado of [-1, 1]) caixa(p, lado * (LARGURA_SALA / 2 - 0.08), 0.39, -1.52, 0.16, 0.78, 1.4, BRANCO);
    const passo = LARGURA_SALA / 6;
    const larguraVidro = passo - 0.12;
    for (let indice = 0; indice < 6; indice++) {
      const x = -LARGURA_SALA / 2 + passo * (indice + 0.5);
      objeto(p, new THREE.BoxGeometry(larguraVidro, 0.81, 0.035), vidroJanela, x, 1.205, -2.17);
      caixa(p, x, 1.65, -2.17, passo - 0.02, 0.06, 0.11, BRANCO);
      for (const dx of [-(passo - 0.08) / 2, (passo - 0.08) / 2]) caixa(p, x + dx, 1.2, -2.17, 0.065, 0.93, 0.12, BRANCO);
    }
  };
  const luminaria = (p: THREE.Object3D) => {
    caixa(p, -0.72, 1.13, -0.04, 0.28, 0.07, 0.24, MARINHO);
    caixa(p, -0.72, 1.43, -0.04, 0.045, 0.58, 0.045, 0xb19b72);
    objeto(p, new THREE.CylinderGeometry(0.09, 0.2, 0.17, 16), tinta(BRANCO), -0.72, 1.76, -0.04);
    objeto(p, new THREE.CylinderGeometry(0.17, 0.17, 0.02, 16), new THREE.MeshBasicMaterial({ color: 0xffde9a }), -0.72, 1.67, -0.04);
    const luzLocal = new THREE.PointLight(0xffc583, 1.35, 2.15);
    luzLocal.position.set(-0.72, 1.6, -0.04);
    p.add(luzLocal);
  };
  const vidros = CORES.map((cor) => new THREE.MeshPhysicalMaterial({
    color: cor,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
    roughness: 0.13,
    metalness: 0.06,
    clearcoat: 1,
  }));

  const qtdAndares = Math.max(1, Math.ceil(advogados.length / MESAS_POR_ANDAR));
  for (let n = 0; n < qtdAndares; n++) {
    const piso = new THREE.Group();
    raiz.add(piso);
    andares.push(piso);
    piso.position.set(0, n * ALTURA_ANDAR, -n * 2);
    janela(piso);
    caixa(piso, 0, -0.18, 0, LARGURA_SALA, 0.34, 4.5, BRANCO);
    for (let j = 0; j < 16; j++) {
      const emenda = -4 + (j % 4) * 2;
      for (const [a, b] of [[-LARGURA_SALA / 2, emenda], [emenda, LARGURA_SALA / 2]]) {
        caixa(piso, (a + b) / 2, 0.016, -2.1 + j * 0.28, b - a - 0.013, 0.038, 0.274, MADEIRA[(j + (a === -LARGURA_SALA / 2 ? 0 : 1)) % 4]);
      }
    }
    for (let i = 0; i < MESAS_POR_ANDAR; i++) {
      const advogado = advogados[n * MESAS_POR_ANDAR + i];
      if (!advogado) continue;
      const nome = advogado.nome_completo.split(/\s+/)[0];
      /* O sexo informado no cadastro (opcional) decide uniforme e cabelo da
         figura. Quando não foi informado, ele é deduzido do primeiro nome
         (Ana/Clara/Eva x Bruno/Daniel/Felipe). */
      const feminino = advogado.sexo ? advogado.sexo === "F" : /a$/i.test(nome);
      const p = new THREE.Group();
      piso.add(p);
      p.position.x = (i - (MESAS_POR_ANDAR - 1) / 2) * ESPACO_MESA;

      caixa(p, 0, 1.02, 0.45, 4, 0.14, 1.48, BRANCO);
      for (const x of [-1.76, 1.76]) caixa(p, x, 0.51, 0.45, 0.13, 1, 1.24, BRANCO);
      caixa(p, 0, 1.5, 0.59, 0.87, 0.52, 0.08, MARINHO);
      caixa(p, 0, 1.22, 0.59, 0.12, 0.3, 0.1, MARINHO);
      caixa(p, 0, 0.7, -0.72, 0.7, 0.15, 0.65, BRANCO);
      objeto(p, new THREE.CylinderGeometry(0.35, 0.29, 0.66, 6), tinta(feminino ? 0xb8a37e : MARINHO), 0, 1.23, -0.68);
      objeto(p, new THREE.SphereGeometry(0.34, ...segmentosFigura), tinta(0xf1e8da), 0, 1.88, -0.66);
      objeto(p, new THREE.SphereGeometry(0.35, ...segmentosFigura), tinta(0x544d48), 0, 2.04, -0.7).scale.y = 0.63;
      if (feminino) {
        const mecha = (x: number, y: number, z: number, largura: number, altura: number, profundidade: number) => {
          const m = objeto(p, new THREE.SphereGeometry(1, ...segmentosMecha), tinta(0x544d48), x, y, z);
          m.scale.set(largura, altura, profundidade);
          return m;
        };
        mecha(0, 1.76, -0.89, 0.35, 0.49, 0.2);
        for (const lado of [-1, 1]) mecha(lado * 0.264, 1.77, -0.67, 0.096, 0.38, 0.13).rotation.z = lado * 0.07;
      }

      /* Planta de chão atrás do ombro direito da figura, do lado oposto à estante. */
      const vaso = new THREE.Group();
      p.add(vaso);
      vaso.position.set(-1.12, 0.035, -1.46);
      objeto(vaso, new THREE.CylinderGeometry(0.27, 0.2, 0.47, 16), tinta(0xf2eee6), 0, 0.235, 0);
      objeto(vaso, new THREE.CylinderGeometry(0.249, 0.249, 0.018, 16), tinta(0x76614e), 0, 0.473, 0);
      for (let folha = 0; folha < 9; folha++) {
        const ramo = new THREE.Group();
        vaso.add(ramo);
        ramo.position.y = 0.48;
        ramo.rotation.y = folha * 2.4;
        ramo.rotation.z = 0.12 + (folha % 4) * 0.15;
        const alturaFolha = 0.66 + (folha % 3) * 0.13;
        objeto(ramo, new THREE.CylinderGeometry(0.011, 0.018, alturaFolha, 6), tinta(0x667f68), 0, alturaFolha / 2, 0);
        const lamina = objeto(ramo, new THREE.SphereGeometry(1, 8, 6), tinta(folha % 2 ? 0x80957c : 0x667f68), -0.06, alturaFolha + 0.17, 0);
        lamina.scale.set(0.085, 0.29, 0.032);
        lamina.rotation.z = 0.32;
      }

      caixa(p, 1.25, 0.83, -1.54, 1.4, 0.12, 0.64, BRANCO);
      for (const x of [0.61, 1.89]) caixa(p, x, 0.43, -1.54, 0.1, 0.84, 0.64, BRANCO);
      caixa(p, 0, 0.93, 1.19, 1.2, 0.23, 0.1, MARINHO);
      objeto(p, new THREE.PlaneGeometry(1.18, 0.22), new THREE.MeshBasicMaterial({ map: textoEmCanvas(nome, 384, 72, "500 48px Arial", "white", "#20354c") }), 0, 0.93, 1.242);
      luminaria(p);

      for (let k = 0; k < 3; k++) {
        const x = k === 0 ? -1.32 : 1.25;
        const z = k === 2 ? -1.54 : 0.66;
        const base = k === 2 ? 0.9 : 1.1;
        const valor = k === 0 ? advogado.em_aberto : k === 1 ? advogado.entregues_semana : advogado.entregues_anterior;
        const altura = 0.032 * valor;
        const bandeja = caixa(p, x, base + 0.028, z, 0.91, 0.055, 0.69, MARINHO);
        const info = { nome, k, valor, vencidos: advogado.vencidos };
        bandeja.userData.info = info;
        alvos.push(bandeja);
        const quantidade = Math.ceil(valor / 5);
        for (let b = 0; b < quantidade; b++) {
          const alturaBloco = altura / quantidade;
          const geo = new THREE.BoxGeometry(0.84, alturaBloco * 0.92, 0.61);
          const bloco = objeto(p, geo, vidros[k], x, base + 0.06 + (b + 0.5) * alturaBloco, z);
          bloco.castShadow = false;
          bloco.userData.info = info;
          alvos.push(bloco);
          bloco.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: CORES[k], transparent: true, opacity: 0.78 })));
        }
        if (k === 0 && advogado.vencidos) placa(p, "!", x, base + altura + 0.22, z, 0.55);
      }

      /* Toda a estação de trabalho responde ao clique (abre a ficha lateral). */
      p.traverse((no) => { no.userData.pessoa = advogado.id; });
      pessoas.push({ advogado, grupo: p, andar: n });
    }
  }

  caixa(raiz, 0, -0.48, 0, 160, 0.15, 160, FUNDO);

  const luz = new THREE.DirectionalLight(0xfff8e9, 1.65);
  luz.position.set(-5, 16, 10);
  luz.castShadow = true;
  Object.assign(luz.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16 });
  luz.shadow.mapSize.set(2048, 2048);
  luz.shadow.normalBias = 0.025;
  luz.shadow.intensity = 0.38;
  luz.shadow.radius = 3;
  raiz.add(luz, new THREE.HemisphereLight(0xffffff, 0xc2b6a7, 2));

  return { raiz, alvos, pessoas, andares };
}

/* ---------------------------------- cena ---------------------------------- */

function Cena({ advogados, filtro, controles, refDesenhar, refsCartoes, refTooltip, aoSelecionar, sombras, detalhe }: {
  advogados: AdvogadoDaSala[];
  filtro: string;
  sombras: boolean;
  detalhe: DetalheFigura;
  controles: React.MutableRefObject<Controles>;
  /** Deixa o botão "Restaurar câmera" redesenhar a cena. */
  refDesenhar: React.MutableRefObject<(() => void) | null>;
  refsCartoes: React.MutableRefObject<Map<string, HTMLButtonElement>>;
  refTooltip: React.RefObject<HTMLDivElement | null>;
  aoSelecionar: (advogado: AdvogadoDaSala) => void;
}) {
  const { scene, camera, gl, invalidate } = useThree();
  const sala = useMemo(() => construirSala(advogados, detalhe), [advogados, detalhe]);
  const gesto = useRef<{ x: number; y: number; a: number; h: number; movido: boolean } | null>(null);
  const raio = useRef(new THREE.Raycaster());
  const filtroAtual = useRef(filtro);
  const selecionar = useRef(aoSelecionar);
  selecionar.current = aoSelecionar;

  useEffect(() => {
    scene.add(sala.raiz);
    gl.setClearColor(FUNDO);
    gl.shadowMap.enabled = sombras;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    return () => {
      scene.remove(sala.raiz);
      descartar(sala.raiz);
    };
  }, [scene, gl, sala, sombras]);

  useEffect(() => {
    filtroAtual.current = filtro;
    sala.andares.forEach((piso, indice) => { piso.visible = filtro === "todos" || String(indice) === filtro; });
    if (refTooltip.current) refTooltip.current.style.display = "none";
  }, [filtro, sala, refTooltip]);

  const desenhar = useCallback(() => {
    const tela = gl.domElement;
    const largura = tela.clientWidth;
    const altura = tela.clientHeight;
    if (!largura || !altura) return;
    const aspecto = largura / altura;
    const selecionado = filtroAtual.current === "todos" ? null : Number(filtroAtual.current);
    const qtdAndares = sala.andares.length;
    const escalaBase = selecionado === null ? 2.55 + (qtdAndares - 1) * 2.5 : 3.1;
    const escala = Math.max(escalaBase, 13.2 / aspecto) / controles.current.zoom;

    const cameraOrto = camera as THREE.OrthographicCamera;
    cameraOrto.left = -escala * aspecto;
    cameraOrto.right = escala * aspecto;
    cameraOrto.top = escala;
    cameraOrto.bottom = -escala;
    cameraOrto.near = 0.1;
    cameraOrto.far = 150;
    const y = selecionado === null ? ((qtdAndares - 1) * ALTURA_ANDAR) / 2 + 0.85 : selecionado * ALTURA_ANDAR + 1.15;
    const z = selecionado === null ? -(qtdAndares - 1) * 0.8 : -(selecionado * 1.2 + 0.8);
    const { azimute, elevacao } = controles.current;
    cameraOrto.position.set(
      26 * Math.cos(elevacao) * Math.sin(azimute),
      y + 26 * Math.sin(elevacao),
      z + 26 * Math.cos(elevacao) * Math.cos(azimute),
    );
    cameraOrto.lookAt(0, y, z);
    cameraOrto.updateProjectionMatrix();
    sala.raiz.updateMatrixWorld(true);
    cameraOrto.updateMatrixWorld(true);

    for (const { advogado, grupo, andar } of sala.pessoas) {
      const cartao = refsCartoes.current.get(advogado.id);
      if (!cartao) continue;
      const posicao = grupo.localToWorld(new THREE.Vector3(0, 2.46, -0.7)).project(cameraOrto);
      const fora = !sala.andares[andar]?.visible || Math.abs(posicao.x) > 0.96 || Math.abs(posicao.y) > 0.94;
      cartao.style.display = fora ? "none" : "block";
      cartao.style.left = `${50 + 50 * posicao.x}%`;
      cartao.style.top = `${50 - 50 * posicao.y}%`;
    }
    /* Como no protótipo, a cena é desenhada sob demanda — nada de laço contínuo. */
    invalidate();
  }, [camera, controles, gl, invalidate, refsCartoes, sala]);

  useEffect(() => {
    refDesenhar.current = desenhar;
    desenhar();
  }, [desenhar, filtro, refDesenhar]);

  useEffect(() => {
    const tela = gl.domElement;

    const advogadoSobPonteiro = (evento: PointerEvent) => {
      const limite = tela.getBoundingClientRect();
      const coordenadas = new THREE.Vector2(
        ((evento.clientX - limite.left) / limite.width) * 2 - 1,
        1 - ((evento.clientY - limite.top) / limite.height) * 2,
      );
      raio.current.setFromCamera(coordenadas, camera);
      const gruposVisiveis = sala.pessoas.filter(({ andar }) => sala.andares[andar]?.visible).map(({ grupo }) => grupo);
      const pessoaNaCena = raio.current.intersectObjects(gruposVisiveis, true)[0]?.object.userData.pessoa as string | undefined;
      const pessoaNaBandeja = pessoaNaCena ?? (raio.current.intersectObjects(
        sala.alvos.filter((alvo) => alvo.parent?.parent?.visible),
        false,
      )[0]?.object.userData.pessoa as string | undefined);
      return pessoaNaBandeja ? sala.pessoas.find(({ advogado }) => advogado.id === pessoaNaBandeja)?.advogado ?? null : null;
    };

    const consultar = (evento: PointerEvent) => {
      const dica = refTooltip.current;
      const limite = tela.getBoundingClientRect();
      const x = evento.clientX - limite.left;
      const y = evento.clientY - limite.top;
      tela.style.cursor = advogadoSobPonteiro(evento) ? "pointer" : "";
      raio.current.setFromCamera(new THREE.Vector2((x / limite.width) * 2 - 1, 1 - (y / limite.height) * 2), camera);
      const acerto = raio.current.intersectObjects(sala.alvos.filter((alvo) => alvo.parent?.parent?.visible), false)[0];
      if (!dica) return;
      const info = acerto?.object.userData.info as { nome: string; k: number; valor: number; vencidos: number } | undefined;
      if (!acerto || !info) {
        dica.style.display = "none";
        return;
      }
      dica.textContent = `${info.nome} · ${CATEGORIAS[info.k]} · ${info.valor}${info.k === 0 ? ` (${info.vencidos} vencidos)` : ""}`;
      dica.style.display = "block";
      dica.style.left = `${Math.max(4, Math.min(x + 12, limite.width - dica.offsetWidth - 6))}px`;
      dica.style.top = `${Math.max(4, y - 42)}px`;
    };

    const aoPressionar = (evento: PointerEvent) => {
      gesto.current = { x: evento.clientX, y: evento.clientY, a: controles.current.azimute, h: controles.current.elevacao, movido: false };
      tela.setPointerCapture(evento.pointerId);
    };
    const aoMover = (evento: PointerEvent) => {
      if (!gesto.current) {
        consultar(evento);
        return;
      }
      const dx = evento.clientX - gesto.current.x;
      const dy = evento.clientY - gesto.current.y;
      if (Math.hypot(dx, dy) > 4) gesto.current.movido = true;
      if (gesto.current.movido) {
        tela.style.cursor = "";
        if (refTooltip.current) refTooltip.current.style.display = "none";
        controles.current.azimute = gesto.current.a - dx * 0.008;
        controles.current.elevacao = Math.max(0.1, Math.min(0.98, gesto.current.h + dy * 0.005));
        desenhar();
      }
    };
    const aoSoltar = (evento: PointerEvent) => {
      const eraGesto = gesto.current;
      gesto.current = null;
      if (eraGesto && !eraGesto.movido) {
        consultar(evento);
        const advogado = advogadoSobPonteiro(evento);
        if (advogado) selecionar.current(advogado);
      }
    };
    const aoCancelar = () => { gesto.current = null; tela.style.cursor = ""; };
    const aoRolar = (evento: WheelEvent) => {
      evento.preventDefault();
      controles.current.zoom = Math.max(0.7, Math.min(2.2, controles.current.zoom * Math.exp(-evento.deltaY * 0.001)));
      if (refTooltip.current) refTooltip.current.style.display = "none";
      desenhar();
    };
    const aoSair = () => {
      tela.style.cursor = "";
      if (refTooltip.current) refTooltip.current.style.display = "none";
    };

    tela.addEventListener("pointerdown", aoPressionar);
    tela.addEventListener("pointermove", aoMover);
    tela.addEventListener("pointerup", aoSoltar);
    tela.addEventListener("pointercancel", aoCancelar);
    tela.addEventListener("pointerleave", aoSair);
    tela.addEventListener("wheel", aoRolar, { passive: false });
    const observador = new ResizeObserver(() => {
      desenhar();
      /* O R3F reajusta a câmera ao mudar o tamanho; o quadro seguinte volta ao enquadramento do protótipo. */
      requestAnimationFrame(() => desenhar());
    });
    observador.observe(tela);
    return () => {
      tela.removeEventListener("pointerdown", aoPressionar);
      tela.removeEventListener("pointermove", aoMover);
      tela.removeEventListener("pointerup", aoSoltar);
      tela.removeEventListener("pointercancel", aoCancelar);
      tela.removeEventListener("pointerleave", aoSair);
      tela.removeEventListener("wheel", aoRolar);
      observador.disconnect();
    };
  }, [camera, controles, desenhar, gl, refTooltip, sala]);

  return null;
}

/* --------------------------------- página --------------------------------- */

export default function Sala3D({ advogados, selecionadoId, onSelecionar, ordem, onOrdemChange, onFalha }: Sala3DProps) {
  const qtdAndares = Math.max(1, Math.ceil(advogados.length / MESAS_POR_ANDAR));
  const [filtro, setFiltro] = useState("todos");
  const qualidadeSala = useUiStore((estado) => estado.qualidadeSala);
  const setQualidadeSala = useUiStore((estado) => estado.setQualidadeSala);
  const controles = useRef<Controles>({ ...CAMERA_INICIAL });
  const refDesenhar = useRef<(() => void) | null>(null);
  const refsCartoes = useRef(new Map<string, HTMLButtonElement>());
  const refTooltip = useRef<HTMLDivElement>(null);
  const [nivel, setNivel] = useState(() => nivelParaEscolha(qualidadeSala));
  const [sem3D, setSem3D] = useState(false);
  const qualidade = NIVEIS_QUALIDADE[nivel];
  /* Objeto estável entre renders: um novo a cada render faria o R3F reconfigurar o renderizador. */
  const atributosGl = useMemo(
    () => ({ antialias: qualidade.antialias, alpha: true, powerPreference: "default" as const }),
    [qualidade.antialias],
  );

  const tentarProximoNivel = () => {
    if (nivel < NIVEIS_QUALIDADE.length - 1) setNivel(nivel + 1);
    else setSem3D(true);
  };

  useEffect(() => {
    setNivel(nivelParaEscolha(qualidadeSala));
    setSem3D(false);
  }, [qualidadeSala]);

  useEffect(() => {
    if (filtro !== "todos" && Number(filtro) >= qtdAndares) setFiltro("todos");
  }, [filtro, qtdAndares]);

  const rotuloAndar = (indice: number) =>
    qtdAndares === 2 ? (indice === 0 ? "Térreo" : "Superior") : `Andar ${indice + 1}`;

  return <div className="space-y-3">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-52">
          <FormField label="Andar" htmlFor="sala-andar">
            <Select id="sala-andar" value={filtro} onChange={(evento) => setFiltro(evento.target.value)}>
              <option value="todos">Visão geral</option>
              {Array.from({ length: qtdAndares }, (_, indice) => <option key={indice} value={String(indice)}>{rotuloAndar(indice)}</option>)}
            </Select>
          </FormField>
        </div>
        <div className="w-52">
          <FormField label="Ordenar por" htmlFor="sala-ordem">
            <Select id="sala-ordem" value={ordem} onChange={(evento) => onOrdemChange(evento.target.value as OrdemSala)}>
              <option value="az">A-Z</option>
              <option value="za">Z-A</option>
              <option value="maior">Maior produtividade</option>
              <option value="menor">Menor produtividade</option>
            </Select>
          </FormField>
        </div>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-44">
          <FormField label="Qualidade" htmlFor="sala-qualidade">
            <Select id="sala-qualidade" value={qualidadeSala} onChange={(evento) => setQualidadeSala(evento.target.value as QualidadeSala)}>
              <option value="auto">Automática</option>
              <option value="maxima">Máxima</option>
              <option value="normal">Normal</option>
              <option value="baixa">Baixa</option>
            </Select>
          </FormField>
        </div>
        <span className="text-[10px] text-muted-foreground">{sem3D ? "3D indisponível" : `em uso: ${ROTULOS_QUALIDADE[nivel]}`}</span>
        <Button variant="secondary" size="sm" onClick={() => { controles.current = { ...CAMERA_INICIAL }; refDesenhar.current?.(); }}>Restaurar câmera</Button>
      </div>
    </div>

    <div data-testid="sala-canvas" role="img" aria-label="Sala do escritório em 3D com a carga de cada advogado" className="relative h-[620px] overflow-hidden rounded-md border border-border bg-[#f3f2ef]">
      {sem3D
        ? <AvisoSem3D onFalha={onFalha} />
        : <LimiteDaSala key={nivel} onFalha={tentarProximoNivel}>
            <Canvas frameloop="demand" orthographic shadows={qualidade.sombras} dpr={qualidade.dpr} gl={atributosGl} camera={{ position: [8, 11, 24], zoom: 1, near: 0.1, far: 150 }}>
              <Cena advogados={advogados} filtro={filtro} controles={controles} refDesenhar={refDesenhar} refsCartoes={refsCartoes} refTooltip={refTooltip} aoSelecionar={onSelecionar} sombras={qualidade.sombras} detalhe={qualidade.detalhe} />
            </Canvas>
          </LimiteDaSala>}

      <div className="pointer-events-none absolute inset-0 z-20">
        {advogados.map((advogado) => {
          const nome = advogado.nome_completo.split(/\s+/)[0];
          const urgente = advogado.vencidos > 0;
          return <button
            key={advogado.id}
            type="button"
            ref={(elemento) => { if (elemento) refsCartoes.current.set(advogado.id, elemento); else refsCartoes.current.delete(advogado.id); }}
            data-testid={`sala-card-${advogado.id}`}
            onClick={() => onSelecionar(advogado)}
            style={{ left: "50%", top: "50%", display: "none" }}
            className={`sala-marcador pointer-events-auto absolute -translate-x-1/2 -translate-y-full ${urgente ? "urgente" : ""} ${selecionadoId === advogado.id ? "ring-2 ring-gold-400" : ""}`}
          >
            <strong className="block">{nome}</strong>
            <span className="block">{urgente ? `${advogado.vencidos} vencido${advogado.vencidos > 1 ? "s" : ""}` : `${advogado.em_aberto} em aberto`}</span>
          </button>;
        })}
      </div>

      <div ref={refTooltip} className="pointer-events-none absolute z-30 hidden rounded-[5px] bg-[#172c43] px-3.5 py-2 text-xs text-white shadow" />
    </div>
  </div>;
}

export type { Sala3DProps };

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import type { AdvogadoDaSala } from "@/types";
import { Button, FormField, Select } from "@/components/kit";

const CORES = {
  navy: 0x20354c,
  navyClaro: 0x2c4a68,
  dourado: 0xd7ab52,
  madeira: 0xdcbf95,
  branco: 0xf7f8f6,
  aberto: 0x719ab6,
  semanaAnterior: 0x9d98b4,
  verde: 0x5f9e78,
  vermelho: 0xc2574f,
  vidro: 0xdfe9ee,
};

interface Sala3DProps {
  advogados: AdvogadoDaSala[];
  selecionadoId: string | null;
  onSelecionar: (advogado: AdvogadoDaSala) => void;
  /** Chamado quando o navegador não consegue abrir a cena 3D. */
  onFalha: () => void;
}

interface CameraControles {
  azimute: number;
  elevacao: number;
  /** null = enquadramento automático de todo o prédio. */
  zoom: number | null;
}

interface PontoCartao {
  advogado: AdvogadoDaSala;
  andarY: number;
  mesaX: number;
}

function criarTexturaNome(nome: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const contexto = canvas.getContext("2d");
  if (contexto) {
    contexto.fillStyle = "#20354c";
    contexto.fillRect(0, 0, canvas.width, canvas.height);
    contexto.fillStyle = "#f7f8f6";
    contexto.font = "600 34px Arial";
    contexto.textAlign = "center";
    contexto.textBaseline = "middle";
    contexto.fillText(nome.slice(0, 30), canvas.width / 2, canvas.height / 2);
  }
  const textura = new THREE.CanvasTexture(canvas);
  textura.colorSpace = THREE.SRGBColorSpace;
  return textura;
}

function PlacaNome({ nome, x, y, selecionado, aoSelecionar }: { nome: string; x: number; y: number; selecionado: boolean; aoSelecionar: () => void }) {
  const textura = useMemo(() => criarTexturaNome(nome), [nome]);
  useEffect(() => () => textura.dispose(), [textura]);
  return <mesh position={[x, y, -0.78]} rotation={[-Math.PI / 2, 0, 0]} onClick={aoSelecionar}>
    <planeGeometry args={[1.35, 0.34]} />
    <meshBasicMaterial map={textura} side={THREE.DoubleSide} />
    {selecionado ? <mesh position={[0, 0, -0.01]}><planeGeometry args={[1.42, 0.41]} /><meshBasicMaterial color={CORES.dourado} side={THREE.DoubleSide} /></mesh> : null}
  </mesh>;
}

function Pessoa({ x, y, z, advogado, aoSelecionar }: { x: number; y: number; z: number; advogado: AdvogadoDaSala; aoSelecionar: () => void }) {
  const roupa = advogado.ativo_distribuicao ? (advogado.perfil === "admin" ? CORES.navyClaro : CORES.madeira) : 0x9b9b91;
  return <group position={[x, y, z]} onClick={aoSelecionar}>
    <mesh position={[0, 0.38, 0]} castShadow><cylinderGeometry args={[0.3, 0.38, 0.72, 12]} /><meshStandardMaterial color={roupa} /></mesh>
    <mesh position={[0, 0.92, 0]} castShadow><sphereGeometry args={[0.25, 16, 12]} /><meshStandardMaterial color={0xe7c6a5} /></mesh>
    <mesh position={[0, 1.07, -0.03]} castShadow><sphereGeometry args={[0.255, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color={0x493a31} /></mesh>
    <mesh position={[0, 0.08, 0]}><boxGeometry args={[0.65, 0.08, 0.62]} /><meshStandardMaterial color={CORES.navy} /></mesh>
    <mesh position={[0, 0.42, -0.27]}><boxGeometry args={[0.07, 0.7, 0.08]} /><meshStandardMaterial color={CORES.navy} /></mesh>
  </group>;
}

function Bandeja({
  advogado,
  x,
  y,
  cor,
  valor,
  titulo,
  selecionada,
  aoSelecionar,
  aoTooltip,
}: {
  advogado: AdvogadoDaSala;
  x: number;
  y: number;
  cor: number;
  valor: number;
  titulo: string;
  selecionada: boolean;
  aoSelecionar: () => void;
  aoTooltip: (texto: string, evento: THREE.Event | null) => void;
}) {
  const blocos = Math.ceil(valor / 5);
  const mostrarTooltip = (evento: THREE.Event) => {
    const vencidos = titulo === "Em aberto" && advogado.vencidos > 0 ? ` · ${advogado.vencidos} vencidas` : "";
    aoTooltip(`${titulo} · ${valor} ${titulo === "Em aberto" ? "tarefas" : "entregas"}${vencidos}`, evento);
  };
  return <group position={[x, y, -0.35]} onPointerMove={mostrarTooltip} onPointerOut={() => aoTooltip("", null)} onClick={aoSelecionar}>
    <mesh position={[0, 0.04, 0]} castShadow><boxGeometry args={[0.62, 0.1, 0.58]} /><meshStandardMaterial color={selecionada ? CORES.dourado : CORES.madeira} /></mesh>
    {Array.from({ length: blocos }, (_, indice) => <mesh key={indice} position={[0, 0.15 + indice * 0.25, 0]} castShadow>
      <boxGeometry args={[0.43, 0.22, 0.42]} />
      <meshStandardMaterial color={cor} transparent opacity={0.72} roughness={0.22} metalness={0.08} />
    </mesh>)}
    <PlacaTexto texto={titulo === "Entregues na semana" ? "Na semana" : titulo} x={0} y={0.17} z={-0.43} cor={selecionada ? CORES.dourado : CORES.navyClaro} largura={0.76} />
  </group>;
}

function PlacaTexto({ texto, x, y, z, cor, largura = 0.72 }: { texto: string; x: number; y: number; z: number; cor: number; largura?: number }) {
  const textura = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const contexto = canvas.getContext("2d");
    if (contexto) {
      contexto.fillStyle = "#f7f8f6";
      contexto.fillRect(0, 0, canvas.width, canvas.height);
      contexto.fillStyle = "#20354c";
      contexto.font = "600 38px Arial";
      contexto.textAlign = "center";
      contexto.textBaseline = "middle";
      contexto.fillText(texto, canvas.width / 2, canvas.height / 2, 490);
    }
    const mapa = new THREE.CanvasTexture(canvas);
    mapa.colorSpace = THREE.SRGBColorSpace;
    return mapa;
  }, [texto]);
  useEffect(() => () => textura.dispose(), [textura]);
  return <group position={[x, y, z]}>
    <mesh><boxGeometry args={[largura, 0.28, 0.04]} /><meshStandardMaterial color={cor} /></mesh>
    <mesh position={[0, 0, 0.026]}><planeGeometry args={[largura - 0.08, 0.2]} /><meshBasicMaterial map={textura} /></mesh>
  </group>;
}

function Mesa({ advogado, andarY, mesaX, selecionado, onSelecionar, onTooltip }: {
  advogado: AdvogadoDaSala;
  andarY: number;
  mesaX: number;
  selecionado: boolean;
  onSelecionar: () => void;
  onTooltip: (texto: string, evento: THREE.Event | null) => void;
}) {
  const bandejas = [
    { titulo: "Em aberto", valor: advogado.em_aberto, cor: CORES.aberto, dx: -0.78 },
    { titulo: "Entregues na semana", valor: advogado.entregues_semana, cor: CORES.dourado, dx: 0 },
    { titulo: "Semana anterior", valor: advogado.entregues_anterior, cor: CORES.semanaAnterior, dx: 0.78 },
  ];
  return <group>
    <mesh position={[mesaX, andarY + 1.03, 0.2]} castShadow onClick={onSelecionar}><boxGeometry args={[2.9, 0.16, 1.9]} /><meshStandardMaterial color={CORES.madeira} /></mesh>
    {[-1.25, 1.25].flatMap((dx) => [-0.55, 0.95].map((z) => <mesh key={`${dx}-${z}`} position={[mesaX + dx, andarY + 0.5, z + 0.2]} castShadow><boxGeometry args={[0.12, 1.05, 0.12]} /><meshStandardMaterial color={CORES.navyClaro} /></mesh>))}
    <mesh position={[mesaX, andarY + 1.62, 0.91]} castShadow onClick={onSelecionar}><boxGeometry args={[1.0, 0.64, 0.08]} /><meshStandardMaterial color={CORES.navy} /></mesh>
    <mesh position={[mesaX, andarY + 1.31, 0.91]}><boxGeometry args={[0.82, 0.05, 0.02]} /><meshStandardMaterial color={CORES.navyClaro} /></mesh>
    <mesh position={[mesaX, andarY + 1.35, 0.91]}><boxGeometry args={[0.18, 0.08, 0.08]} /><meshStandardMaterial color={CORES.verde} /></mesh>
    <mesh position={[mesaX, andarY + 0.85, 1.83]}><boxGeometry args={[0.76, 0.09, 0.68]} /><meshStandardMaterial color={CORES.navy} /></mesh>
    <mesh position={[mesaX, andarY + 1.26, 1.83]}><boxGeometry args={[0.08, 0.78, 0.08]} /><meshStandardMaterial color={CORES.navy} /></mesh>
    <mesh position={[mesaX, andarY + 0.28, 1.87]}><cylinderGeometry args={[0.28, 0.32, 0.09, 12]} /><meshStandardMaterial color={CORES.navy} /></mesh>
    <mesh position={[mesaX, andarY + 0.55, 1.87]}><cylinderGeometry args={[0.07, 0.07, 0.5, 10]} /><meshStandardMaterial color={CORES.navy} /></mesh>
    <Pessoa x={mesaX} y={andarY} z={1.62} advogado={advogado} aoSelecionar={onSelecionar} />
    <PlacaNome nome={advogado.nome_completo} x={mesaX} y={andarY + 1.13} selecionado={selecionado} aoSelecionar={onSelecionar} />
    {bandejas.map((bandeja) => <Bandeja key={bandeja.titulo} advogado={advogado} x={mesaX + bandeja.dx} y={andarY + 1.13} cor={bandeja.cor} valor={bandeja.valor} titulo={bandeja.titulo} selecionada={selecionado} aoSelecionar={onSelecionar} aoTooltip={onTooltip} />)}
    {!advogado.ativo_distribuicao ? <PlacaTexto texto="Fora da distribuição" x={mesaX} y={andarY + 1.48} z={0.45} cor={CORES.navyClaro} largura={1.45} /> : null}
    {advogado.vencidos > 0 ? <PlacaTexto texto="!" x={mesaX - 0.78} y={andarY + 1.85 + Math.ceil(advogado.em_aberto / 5) * 0.25} z={-0.34} cor={CORES.vermelho} largura={0.28} /> : null}
  </group>;
}

function Predio({ andares, andaresVisiveis, advogados, selecionadoId, onSelecionar, onTooltip }: {
  andares: number;
  andaresVisiveis: number | null;
  advogados: AdvogadoDaSala[];
  selecionadoId: string | null;
  onSelecionar: (advogado: AdvogadoDaSala) => void;
  onTooltip: (texto: string, evento: THREE.Event | null) => void;
}) {
  return <group>
    {Array.from({ length: andares }, (_, andar) => {
      if (andaresVisiveis !== null && andaresVisiveis !== andar) return null;
      const y = andar * 3.9;
      const advogadosDoAndar = advogados.slice(andar * 3, andar * 3 + 3);
      return <group key={andar}>
        <mesh position={[0, y, 0]} receiveShadow><boxGeometry args={[14, 0.34, 4.5]} /><meshStandardMaterial color={CORES.madeira} /></mesh>
        {Array.from({ length: 6 }, (_, ripa) => <mesh key={ripa} position={[-5.8 + ripa * 2.32, y + 0.18, 0]}><boxGeometry args={[0.045, 0.025, 4.35]} /><meshStandardMaterial color={0xc7a77d} /></mesh>)}
        {[-4.4, 0, 4.4].map((x) => <group key={x} position={[x, y + 2.1, -2.12]}>
          <mesh><boxGeometry args={[3.1, 1.45, 0.16]} /><meshStandardMaterial color={CORES.branco} /></mesh>
          <mesh position={[0, 0, 0.09]}><boxGeometry args={[2.77, 1.12, 0.04]} /><meshStandardMaterial color={CORES.vidro} transparent opacity={0.48} /></mesh>
          <mesh position={[0, 0, 0.12]}><boxGeometry args={[0.06, 1.12, 0.03]} /><meshStandardMaterial color={CORES.branco} /></mesh>
        </group>)}
        {advogadosDoAndar.map((advogado, indice) => {
          const mesaX = (indice - 1) * 4.5;
          return <Mesa key={advogado.id} advogado={advogado} andarY={y} mesaX={mesaX} selecionado={selecionadoId === advogado.id} onSelecionar={() => onSelecionar(advogado)} onTooltip={onTooltip} />;
        })}
      </group>;
    })}
  </group>;
}

function Iluminacao() {
  return <>
    <ambientLight intensity={1.4} />
    <directionalLight position={[12, 22, 12]} intensity={2.2} castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
  </>;
}

function CartoesProjetados({ pontos, refsCartoes, controles, andares, andaresVisiveis, zoomEfetivo }: {
  pontos: PontoCartao[];
  refsCartoes: React.MutableRefObject<Map<string, HTMLButtonElement>>;
  controles: CameraControles;
  andares: number;
  andaresVisiveis: number | null;
  zoomEfetivo: React.MutableRefObject<number>;
}) {
  const { camera, size } = useThree();
  const centro = useMemo(() => new THREE.Vector3(0, (andares - 1) * 1.95 + 1, 0), [andares]);
  useFrame(() => {
    const cameraOrto = camera as THREE.OrthographicCamera;
    const distancia = 35;
    /* Enquanto o gestor não der zoom manual, o prédio inteiro fica enquadrado:
       nenhuma mesa (e nenhum cartão) pode nascer fora da área visível. */
    const zoomAjuste = Math.min(size.width / 18, size.height / ((andares - 1) * 3.9 + 5.5)) * 0.95;
    const zoom = controles.zoom ?? Math.max(12, zoomAjuste);
    zoomEfetivo.current = zoom;
    cameraOrto.position.set(
      centro.x + distancia * Math.cos(controles.elevacao) * Math.sin(controles.azimute),
      centro.y + distancia * Math.sin(controles.elevacao),
      centro.z + distancia * Math.cos(controles.elevacao) * Math.cos(controles.azimute),
    );
    cameraOrto.lookAt(centro);
    cameraOrto.zoom = zoom;
    cameraOrto.updateProjectionMatrix();
    cameraOrto.updateMatrixWorld(true);

    for (const ponto of pontos) {
      const elemento = refsCartoes.current.get(ponto.advogado.id);
      if (!elemento) continue;
      if (andaresVisiveis !== null && Math.floor(ponto.andarY / 3.9) !== andaresVisiveis) {
        elemento.style.display = "none";
        continue;
      }
      const posicaoMundo = new THREE.Vector3(ponto.mesaX, ponto.andarY + 2.7, 0.2);
      const projetado = posicaoMundo.clone().project(cameraOrto);
      const direcaoCamera = cameraOrto.getWorldDirection(new THREE.Vector3());
      const atrasDaCamera = direcaoCamera.dot(posicaoMundo.clone().sub(cameraOrto.position)) <= 0;
      elemento.style.display = atrasDaCamera ? "none" : "block";
      elemento.style.left = `${(projetado.x * 0.5 + 0.5) * size.width}px`;
      elemento.style.top = `${(-projetado.y * 0.5 + 0.5) * size.height}px`;
    }
  });
  return null;
}

/* Mesmos atributos usados no Canvas: pedir "high-performance" com antialias
   faz a criação do contexto falhar em máquinas sem aceleração de hardware. */
const ATRIBUTOS_WEBGL: WebGLContextAttributes = {
  antialias: false,
  alpha: true,
  powerPreference: "default",
  failIfMajorPerformanceCaveat: false,
};

/** A sala só é montada quando o navegador consegue criar um contexto WebGL. */
function temWebGL() {
  try {
    const canvas = document.createElement("canvas");
    const contexto = canvas.getContext("webgl2", ATRIBUTOS_WEBGL) ?? canvas.getContext("webgl", ATRIBUTOS_WEBGL);
    if (!contexto) return false;
    /* O contexto de teste é descartado na hora: o navegador limita quantos
       contextos WebGL podem existir por página e um vazamento aqui impede a
       cena real de abrir. */
    (contexto.getExtension("WEBGL_lose_context") as WEBGL_lose_context | null)?.loseContext();
    return true;
  } catch {
    return false;
  }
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

  render() {
    if (this.state.falhou) return <AvisoSem3D onFalha={this.props.onFalha} />;
    return this.props.children;
  }
}

export default function Sala3D({ advogados, selecionadoId, onSelecionar, onFalha }: Sala3DProps) {
  const andares = Math.max(1, Math.ceil(advogados.length / 3));
  const [andarSelecionado, setAndarSelecionado] = useState("todos");
  const [controles, setControles] = useState<CameraControles>({ azimute: 0.75, elevacao: 0.5, zoom: null });
  const [tooltip, setTooltip] = useState<{ texto: string; x: number; y: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const refsCartoes = useRef(new Map<string, HTMLButtonElement>());
  const arrasto = useRef<{ x: number; y: number } | null>(null);
  const zoomEfetivo = useRef(46);
  const [suportaWebGL] = useState(temWebGL);
  const andar = andarSelecionado === "todos" ? null : Number(andarSelecionado);
  const pontos = useMemo(() => advogados.map((advogado, indice) => ({ advogado, andarY: Math.floor(indice / 3) * 3.9, mesaX: (indice % 3 - 1) * 4.5 })), [advogados]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const controlarRoda = (evento: WheelEvent) => {
      evento.preventDefault();
      setControles((valor) => ({ ...valor, zoom: THREE.MathUtils.clamp((valor.zoom ?? zoomEfetivo.current) - evento.deltaY * 0.035, 18, 110) }));
    };
    wrapper.addEventListener("wheel", controlarRoda, { passive: false });
    return () => wrapper.removeEventListener("wheel", controlarRoda);
  }, []);

  function arrastar(evento: React.PointerEvent<HTMLDivElement>) {
    if (!arrasto.current) return;
    const dx = evento.clientX - arrasto.current.x;
    const dy = evento.clientY - arrasto.current.y;
    arrasto.current = { x: evento.clientX, y: evento.clientY };
    setControles((valor) => ({ ...valor, azimute: valor.azimute - dx * 0.006, elevacao: THREE.MathUtils.clamp(valor.elevacao + dy * 0.006, 0.15, 1.35) }));
  }

  function atualizarTooltip(texto: string, evento: THREE.Event | null) {
    if (!texto || !evento) {
      setTooltip(null);
      return;
    }
    const mouse = (evento as unknown as { nativeEvent: PointerEvent }).nativeEvent;
    const limite = wrapperRef.current?.getBoundingClientRect();
    if (limite) setTooltip({ texto, x: mouse.clientX - limite.left + 12, y: mouse.clientY - limite.top + 12 });
  }

  return <div ref={wrapperRef} data-testid="sala-canvas" role="img" aria-label="Sala do escritório em 3D com a carga de cada advogado" className="relative h-[620px] overflow-hidden rounded-md border border-border bg-gradient-to-b from-sky-50 to-stone-100 dark:from-navy-900 dark:to-navy-950" onPointerDown={(evento) => { if ((evento.target as HTMLElement).closest("button,select")) return; arrasto.current = { x: evento.clientX, y: evento.clientY }; }} onPointerMove={arrastar} onPointerUp={() => { arrasto.current = null; }} onPointerLeave={() => { arrasto.current = null; }}>
    <div className="absolute bottom-3 left-3 z-30 w-48" onPointerDown={(evento) => evento.stopPropagation()}>
      <FormField label="Andar" htmlFor="sala-andar">
        <Select id="sala-andar" value={andarSelecionado} onChange={(evento) => setAndarSelecionado(evento.target.value)}>
          <option value="todos">Todos os andares</option>
          {Array.from({ length: andares }, (_, indice) => <option key={indice} value={indice}>Andar {indice + 1}</option>)}
        </Select>
      </FormField>
    </div>
    <div className="absolute bottom-3 right-3 z-30 flex gap-2" onPointerDown={(evento) => evento.stopPropagation()}>
      <Button size="icon-sm" aria-label="Diminuir zoom" onClick={() => setControles((valor) => ({ ...valor, zoom: Math.max(18, (valor.zoom ?? zoomEfetivo.current) - 8) }))}>−</Button>
      <Button size="icon-sm" aria-label="Aumentar zoom" onClick={() => setControles((valor) => ({ ...valor, zoom: Math.min(110, (valor.zoom ?? zoomEfetivo.current) + 8) }))}>＋</Button>
      <Button size="sm" onClick={() => setControles({ azimute: 0.75, elevacao: 0.5, zoom: null })}>Centralizar</Button>
    </div>
    {suportaWebGL ? <LimiteDaSala onFalha={onFalha}>
      <Canvas orthographic shadows dpr={[1, 1.75]} gl={ATRIBUTOS_WEBGL} camera={{ zoom: 46, position: [24, 16, 26], near: 0.1, far: 400 }}>
        <Iluminacao />
        <Predio andares={andares} andaresVisiveis={andar} advogados={advogados} selecionadoId={selecionadoId} onSelecionar={onSelecionar} onTooltip={atualizarTooltip} />
        <CartoesProjetados pontos={pontos} refsCartoes={refsCartoes} controles={controles} andares={andares} andaresVisiveis={andar} zoomEfetivo={zoomEfetivo} />
      </Canvas>
    </LimiteDaSala> : <AvisoSem3D onFalha={onFalha} />}
    <div className="pointer-events-none absolute inset-0 z-20">
      {suportaWebGL ? pontos.map(({ advogado }) => <button key={advogado.id} ref={(elemento) => { if (elemento) refsCartoes.current.set(advogado.id, elemento); else refsCartoes.current.delete(advogado.id); }} type="button" data-testid={`sala-card-${advogado.id}`} onClick={() => onSelecionar(advogado)} onPointerDown={(evento) => evento.stopPropagation()} className={`pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 rounded-md border px-3 py-2 text-left shadow-md transition ${selecionadoId === advogado.id ? "border-gold-500 bg-navy-900 text-white ring-2 ring-gold-400" : "border-white/70 bg-white/90 text-navy-950"}`} style={{ left: "50%", top: "50%" }}>
        <strong className="block max-w-40 truncate text-xs">{advogado.nome_completo.split(/\s+/)[0]}</strong>
        <span className={`block text-[10px] ${advogado.vencidos > 0 ? "text-danger" : "text-muted-foreground"}`}>{advogado.vencidos > 0 ? `${advogado.vencidos} vencidos` : `${advogado.em_aberto} em aberto`}</span>
      </button>) : null}
    </div>
    {tooltip ? <div className="pointer-events-none absolute z-30 rounded-sm bg-navy-950 px-2 py-1 text-[10px] text-white shadow" style={{ left: tooltip.x, top: tooltip.y }}>{tooltip.texto}</div> : null}
  </div>;
}

export type { Sala3DProps };

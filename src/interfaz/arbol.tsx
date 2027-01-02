import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ARBOL as D } from './datos.ts';
import { camino, grafo, nodoDe, nombreAscendencia, proponer, repartir } from '../nucleo/arbol.ts';
import { traducir } from '../nucleo/traducir.ts';
import { Aviso, type Contexto } from './comunes.tsx';

const G = grafo(D);
const RADIO = { menor: 42, atributo: 42, notable: 68, clave: 92, joya: 62, inicio: 80 } as const;
// Los colores salen de la temática.
const color = (v: string) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const COLOR = { conservar: color('--bien'), falta: color('--guia'), sobra: color('--mal'), libre: color('--borde2'), siguiente: color('--naranja') };
/** todo: la ruta entera. mios: solo lo que tienes. fuera: lo que tienes y no va en la build. */
type Ver = 'todo' | 'mios' | 'fuera';
type Vista = { x: number; y: number; z: number };
let vistaGuardada: Vista | null = null;

export function Arbol({ ctx }: { ctx: Contexto }) {
  const { p, etapa, estado } = ctx;
  const lienzo = useRef<HTMLCanvasElement>(null), vista = useRef<Vista>(vistaGuardada ?? { x: 0, y: 0, z: 0 });
  const [set, setSet] = useState<0 | 1 | 2>(0), [encima, setEncima] = useState<{ id: string; x: number; y: number } | null>(null), [busca, setBusca] = useState('');
  const total = Object.keys(p.pasivas).length, [ver, setVer] = useState<Ver>('todo'), [marcando, setMarcando] = useState(!total);
  const r = useMemo(() => repartir(D, G, p, etapa!), [p, etapa]);
  const hayComunes = Object.values(p.pasivas).some(s => s === 0);
  const sig = useMemo(() => hayComunes || set === 0 ? proponer(D, G, p, estado.etapas, etapa!, set, Math.max(5, set === 0 ? p.puntosLibres : 5)) : [], [p, etapa, estado.etapas, set]);
  const color = useMemo(() => {
    const m = new Map<string, string>();
    for (const id of [...r.faltan, ...r.ascendencia.guia]) m.set(id, COLOR.falta);
    for (const id of [...r.sobran, ...r.atributos, ...r.otroSet]) m.set(id, COLOR.sobra);
    const guia = new Set(r.ascendencia.guia);
    for (const id of r.conservar) m.set(id, COLOR.conservar);
    for (const id of r.ascendencia.tuyas) m.set(id, guia.has(id) ? COLOR.conservar : COLOR.sobra);
    return m;
  }, [r]);
  const fuera = useMemo(() => { const guia = new Set(r.ascendencia.guia); return [...r.sobran, ...r.atributos, ...r.otroSet, ...r.ascendencia.tuyas.filter(id => !guia.has(id))]; }, [r]), deMas = useMemo(() => new Set(fuera), [fuera]);
  const halla = useMemo(() => { const q = busca.trim().toLowerCase(); return q.length < 3 ? null : new Set(Object.keys(D.nodos).filter(id => { const n = nodoDe(D, id, p.clase)!; return [n.n, ...n.s, ...n.s.map(s => traducir(s) ?? '')].some(s => s.toLowerCase().includes(q)); })); }, [busca, p.clase]);

  const centrar = (ids: string[], margen = 900) => {
    const c = lienzo.current; if (!c || !ids.length) return;
    const xs = ids.map(i => D.nodos[i]!.x), ys = ids.map(i => D.nodos[i]!.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    vista.current = { x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: Math.min(c.clientWidth / (x1 - x0 + margen), c.clientHeight / (y1 - y0 + margen), 0.35) };
    pintar();
  };
  const pintar = () => {
    const c = lienzo.current; if (!c) return;
    const dpr = devicePixelRatio, w = c.clientWidth, h = c.clientHeight, { x, y, z } = vista.current;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    vistaGuardada = vista.current;
    const g = c.getContext('2d')!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
    g.setTransform(z * dpr, 0, 0, z * dpr, (w / 2 - x * z) * dpr, (h / 2 - y * z) * dpr);
    const ve = (n: { x: number; y: number }, m = 800) => Math.abs(n.x - x) < w / 2 / z + m && Math.abs(n.y - y) < h / 2 / z + m;
    const numero = new Map(ver === 'todo' ? sig.map((s, i) => [s.id, i + 1]) : []);
    for (const [a, b, ox, oy] of D.aristas) {
      const A = D.nodos[a]!, B = D.nodos[b]!;
      if (!ve(A) && !ve(B)) continue;
      const ca = ver === 'todo' && color.get(a), cb = ver === 'todo' && color.get(b), tuyas = p.pasivas[a] !== undefined && p.pasivas[b] !== undefined;
      g.strokeStyle = tuyas ? COLOR.conservar : ca && cb ? '#6a5a94' : '#2a2a2d'; g.lineWidth = tuyas ? 22 : ca && cb ? 14 : 10;
      g.beginPath();
      if (ox !== undefined && oy !== undefined) {
        const a0 = Math.atan2(A.y - oy, A.x - ox), a1 = Math.atan2(B.y - oy, B.x - ox);
        let d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        g.arc(ox, oy, Math.hypot(A.x - ox, A.y - oy), a0, a0 + d, d < 0);
      } else { g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); }
      g.stroke();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [id, n] of Object.entries(D.nodos)) {
      if (!ve(n, 150)) continue;
      const mia = p.pasivas[id] !== undefined, sobra = deMas.has(id), col = mia || ver === 'todo' ? color.get(id) : undefined, num = numero.get(id), rad = RADIO[n.t] * (num ? 1.5 : sobra ? 1.25 : 1);
      g.globalAlpha = ver === 'fuera' && mia && !sobra ? 0.35 : 1;
      // Un aro alrededor de las que se salen de la build, para verlas también de lejos.
      if (sobra) { g.beginPath(); g.arc(n.x, n.y, rad + Math.max(46, 5 / z), 0, 7); g.strokeStyle = COLOR.sobra; g.lineWidth = Math.max(18, 2 / z); g.stroke(); }
      g.beginPath(); g.arc(n.x, n.y, rad, 0, 7);
      g.fillStyle = num ? COLOR.siguiente : mia ? col ?? COLOR.conservar : n.t === 'inicio' ? '#8a8a90' : col ? '#221d30' : '#18181a'; g.fill();
      g.lineWidth = halla?.has(id) ? 34 : col ? 16 : 8; g.strokeStyle = halla?.has(id) ? '#ffffff' : num ? COLOR.siguiente : col ?? COLOR.libre; g.stroke();
      if (z > 0.06 && (col || num)) { // signo además del color
        g.fillStyle = num || mia ? '#0c0c0d' : COLOR.falta; g.font = `700 ${rad * 1.25}px "Source Sans 3", "Segoe UI", sans-serif`;
        g.fillText(num ? String(num) : !mia ? '+' : col === COLOR.sobra ? '×' : p.pasivas[id] ? 'I'.repeat(p.pasivas[id]!) : '✓', n.x, n.y + rad * 0.06);
      }
    }
  };
  const ref = useRef(pintar); ref.current = pintar;
  useEffect(() => { pintar(); });
  useEffect(() => {
    const c = lienzo.current!;
    if (!vista.current.z) centrar([D.clases[p.clase]?.inicio ?? '', ...etapa!.pasivas.map(x => x.id)].filter(id => D.nodos[id] && !D.nodos[id]!.a));
    const o = new ResizeObserver(() => ref.current()); o.observe(c);
    const rueda = (e: WheelEvent) => {
      e.preventDefault();
      const b = c.getBoundingClientRect(), v = vista.current, dx = e.clientX - b.left - b.width / 2, dy = e.clientY - b.top - b.height / 2, z = Math.min(0.6, Math.max(0.012, v.z * Math.exp(-e.deltaY * 0.0014)));
      vista.current = { z, x: v.x + dx / v.z - dx / z, y: v.y + dy / v.z - dy / z }; ref.current();
    };
    c.addEventListener('wheel', rueda, { passive: false });
    return () => { o.disconnect(); c.removeEventListener('wheel', rueda); };
  }, []);

  const en = (e: PointerEvent): string | null => {
    const b = lienzo.current!.getBoundingClientRect(), v = vista.current, x = v.x + (e.clientX - b.left - b.width / 2) / v.z, y = v.y + (e.clientY - b.top - b.height / 2) / v.z;
    let mejor: string | null = null, d = Math.max(90, 9 / v.z);
    for (const [id, n] of Object.entries(D.nodos)) { const k = Math.hypot(n.x - x, n.y - y); if (k < d && n.t !== 'inicio') { d = k; mejor = id; } }
    return mejor;
  };
  const arrastre = useRef<{ x: number; y: number; movido: boolean } | null>(null);
  const marcar = (id: string, ruta: boolean) => ctx.personaje(q => {
    const pas = { ...q.pasivas };
    if (pas[id] !== undefined && !ruta) delete pas[id];
    else for (const n of ruta ? camino(D, G, q.clase, Object.keys(pas).filter(k => D.nodos[k]), id) ?? [id] : [id]) if (pas[n] === undefined) pas[n] = D.nodos[n]!.a ? 0 : set;
    return { ...q, pasivas: pas };
  });
  const nodo = encima && nodoDe(D, encima.id, p.clase);
  const nom = (id: string) => { const n = nodoDe(D, id, p.clase); if (!n) return id; return n.t === 'atributo' ? 'Attribute (atributo a elegir)' : n.t === 'joya' ? 'Jewel Socket (hueco para una joya)' : n.t === 'menor' && n.s[0] ? n.s[0] : n.n; };
  const asc = nombreAscendencia(D, etapa!.ascendencia);
  return <section class="pila">
    <div class="fila"><div class="interruptor" role="group" aria-label="Qué se ve">{([['todo', 'Toda la ruta'], ['mios', 'Solo los míos'], ['fuera', `Fuera de la build, ${fuera.length}`]] as const).map(([k, n]) => <button key={k} aria-pressed={ver === k} disabled={k === 'fuera' ? !fuera.length : k === 'mios' && !total} onClick={() => { setVer(k); if (k !== 'todo') centrar((k === 'mios' ? Object.keys(p.pasivas) : fuera).filter(id => D.nodos[id] && !D.nodos[id]!.a), k === 'fuera' ? 2200 : 900); }}>{n}</button>)}</div>
      <label class="marca"><input type="checkbox" checked={marcando} onChange={e => setMarcando(e.currentTarget.checked)} /> Cambiar mis puntos</label>
      {marcando && <label class="marca">Marcar como <select value={set} onChange={e => setSet(Number(e.currentTarget.value) as 0 | 1 | 2)}><option value="0">punto común</option><option value="1">punto del set I</option><option value="2">punto del set II</option></select></label>}
      <input placeholder="Buscar una pasiva" value={busca} onInput={e => setBusca(e.currentTarget.value)} />{halla && <span class="suave peq">{halla.size} encontradas</span>}
      <span class="hueco" /><button onClick={() => centrar([D.clases[p.clase]?.inicio ?? '', ...etapa!.pasivas.map(x => x.id)].filter(id => D.nodos[id] && !D.nodos[id]!.a))}>Centrar la ruta</button></div>
    <div class="arbol">
      <div class="lienzo"><canvas ref={lienzo} aria-label="Árbol de pasivas"
        onPointerDown={e => { arrastre.current = { x: e.clientX, y: e.clientY, movido: false }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={e => {
          const a = arrastre.current;
          if (a) { if (Math.hypot(e.clientX - a.x, e.clientY - a.y) > 4) a.movido = true; if (a.movido) { const v = vista.current; vista.current = { ...v, x: v.x - (e.clientX - a.x) / v.z, y: v.y - (e.clientY - a.y) / v.z }; a.x = e.clientX; a.y = e.clientY; setEncima(null); pintar(); } return; }
          const id = en(e), b = e.currentTarget.getBoundingClientRect(); setEncima(id ? { id, x: e.clientX - b.left, y: e.clientY - b.top } : null);
        }}
        onPointerUp={e => { const a = arrastre.current; arrastre.current = null; if (a && !a.movido) { const id = en(e); if (id && marcando) marcar(id, e.shiftKey); } }} onPointerLeave={() => setEncima(null)} />
        {nodo && encima && <div class="globo" style={{ left: `${Math.min(encima.x + 16, (lienzo.current?.clientWidth ?? 600) - 310)}px`, top: encima.y > 260 ? undefined : `${encima.y + 16}px`, bottom: encima.y > 260 ? `${(lienzo.current?.clientHeight ?? 0) - encima.y + 14}px` : undefined }}>
          <b>{nodo.n}</b>{nodo.a && <span class="suave"> · {nombreAscendencia(D, nodo.a)}</span>}{nodo.s.map(s => { const t = traducir(s); return <div key={s}>{s}{t && <div class="suave">{t}</div>}</div>; })}
          {nodo.t === 'joya' && <div>Hueco para una joya.</div>}</div>}
        <div class="leyenda"><span style={{ color: COLOR.conservar }}>✓ La tienes y va en la build</span><span style={{ color: COLOR.falta }}>+ Te falta</span><span style={{ color: COLOR.sobra }}>× No va en la build</span><span style={{ color: COLOR.siguiente }}>1 Siguiente punto</span></div></div>
      <div class="lado pila">
        {total === 0 && <Aviso>Marca tus pasivas una vez. Un clic pone o quita una; con Mayús, marca todo el camino hasta ella.</Aviso>}
        {total === 0 && <button onClick={() => ctx.personaje(q => ({ ...q, pasivas: Object.fromEntries(r.faltan.map(id => [id, etapa!.pasivas.find(x => x.id === id)!.set])) }), 'Marcadas todas las de la guía. Ahora quita las que no tengas.')}>Marcar las de la guía y quitar las que no tenga</button>}
        {total > 0 && <p>Tienes {r.conservar.length} de las {r.conservar.length + r.faltan.length + r.otroSet.length} pasivas de esta etapa.</p>}
        <div class="fila"><h3 class="hueco">Siguientes puntos{set ? ` del set ${'I'.repeat(set)}` : ''}</h3>{set === 0 && <label class="marca peq suave">Libres <input type="number" min="0" max="200" style="width:64px" value={p.puntosLibres} onChange={e => { const v = Math.max(0, Math.min(200, Number(e.currentTarget.value) || 0)); ctx.personaje(q => ({ ...q, puntosLibres: v })); }} /></label>}</div>
        {sig.length ? <ol>{sig.map(s => <li key={s.id}><button class="enlace" onClick={() => centrar([s.id], 3200)}>{nom(s.id)}</button> <span class="suave">{s.puente ? 'No está en la guía, pero conecta con ella.' : s.hacia && s.hacia !== s.id ? `Camino de ${nom(s.hacia)}.` : ''}</span></li>)}</ol>
          : <p class="suave">{set && !hayComunes ? 'Marca antes tus puntos comunes.' : 'No queda ninguno en esta etapa.'}</p>}
        {total === 0 && <p class="suave peq">Este orden parte de cero. Se ajustará a lo que marques.</p>}
        <p class="suave peq">El archivo de la guía no trae orden. La app va primero a lo que piden las etapas anteriores y, dentro de ellas, a la pasiva notable más cercana.</p>
        {r.sueltas.length > 0 && <Aviso mal>{r.sueltas.length} pasivas marcadas no conectan con el inicio. Revisa si falta alguna en el camino: {r.sueltas.slice(0, 4).map(nom).join(', ')}{r.sueltas.length > 4 ? '…' : ''}</Aviso>}
        {r.sobran.length + r.atributos.length + r.otroSet.length > 0 && <div class="pila" style="gap:6px"><h3 class="mal">Las que se salen de la build</h3>
          {r.sobran.length > 0 && <ul class="de-mas">{r.sobran.map(id => <li key={id}><button class="enlace" onClick={() => centrar([id], 3200)}>{nom(id)}</button>{nodoDe(D, id, p.clase)?.t === 'menor' && <div class="suave peq">{nodoDe(D, id, p.clase)!.n}</div>}</li>)}</ul>}{r.atributos.length > 0 && <p>{r.atributos.length} de atributo.</p>}{r.otroSet.length > 0 && <p>{r.otroSet.length} están en otro set de armas.</p>}
          <p class="suave">No devuelvas ninguna todavía: la app aún no calcula cuánto oro cuesta. Gasta antes los puntos nuevos.</p></div>}
        {etapa!.ascendencia && asc !== p.ascendencia && p.ascendencia && <Aviso>La guía usa {asc} y tú eres {p.ascendencia}. Las {r.ascendencia.guia.length} pasivas de ascendencia de la guía no te sirven hasta que cambies.</Aviso>}
        {r.desconocidas.length > 0 && <Aviso mal>{r.desconocidas.length} pasivas de la guía no existen en esta versión del árbol.</Aviso>}
        {total > 0 && <div><button onClick={() => ctx.personaje(q => ({ ...q, pasivas: {} }), 'Pasivas desmarcadas.')}>Desmarcar todas</button></div>}
        <p class="suave peq">Árbol oficial de GGG, versión {D.version}.</p>
      </div>
    </div>
  </section>;
}

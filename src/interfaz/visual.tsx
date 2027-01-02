// Todo lo que da una referencia visual: iconos, miniaturas, fichas de objeto, barras y ayudas.
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import crudo from './iconos.json';
import { ESTADISTICAS, redondear, type Clave, type Valores, nombreCifra } from '../nucleo/modificadores.ts';
import type { ClaseObjeto, Objeto } from '../nucleo/objetos.ts';
import { RANURAS, type Personaje, type Ranura } from '../nucleo/personaje.ts';
import type { Nivel } from '../nucleo/tiers.ts';
import type { Categoria } from '../nucleo/reglas.ts';

const ICONOS: Record<string, string> = crudo;
/** Iconos dibujados del tema. Por debajo de 18 px no se distinguen y se usa el símbolo liso. */
const RELICARIO: Record<string, string> = { fuego: 'fuego', hielo: 'hielo', rayo: 'rayo', caos: 'caos', daga: 'daga', arma: 'daga', fisico: 'daga', dagas: 'dagas', dano: 'dagas', escudo: 'escudo', armadura: 'escudo', bloqueo: 'escudo', vida: 'corazon', regenerar: 'corazon', absorber: 'colmillos', mana: 'gota', sangre: 'sangre', velocidad: 'reloj', reloj: 'reloj', recarga: 'reloj', gema: 'gema', gemas: 'gema', joya: 'gema', anillo: 'anillo', guia: 'rollo', numeros: 'rollo', orden: 'rollo', mover: 'ala', evasion: 'ala', nivel: 'corona', mejoras: 'corona', arbol: 'arbol', critico: 'diana', precision: 'diana', manto: 'capucha', matar: 'huesos', alijo: 'cofre', subir: 'subir', personaje: 'figura', pechera: 'figura', disco: 'libro', libro: 'libro', probar: 'lupa', panel: 'mapa', bolsa: 'bolsa', frasco: 'frasco', ajustes: 'ajustes', aviso: 'aviso' };
export function Icono({ n, t = 20, c = '' }: { n: string; t?: number; c?: string }) {
  const r = t >= 18 && RELICARIO[n], w = Math.round(t * 1.2);
  if (r) return <img class="ico" src={`relicario/${r}.webp`} width={w} height={w} alt="" />;
  return <svg class={`ico ${c}`} width={t} height={t} viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d={ICONOS[n] ?? ICONOS.objeto!} /></svg>;
}

// ---------- Qué icono y qué color tiene cada cosa ----------
const DE_CLAVE: Partial<Record<Clave, string>> = {
  f: 'fuego', c: 'hielo', l: 'rayo', x: 'caos', hp: 'vida', m: 'mana', es: 'escudo', les: 'escudo', ev: 'evasion', lev: 'evasion', defl: 'evasion', ar: 'armadura', lar: 'armadura', def: 'armadura',
  s: 'fuerza', d: 'destreza', i: 'inteligencia', spr: 'espiritu', lo: 'fisico', hi: 'fisico', wlo: 'daga', whi: 'daga', ipd: 'daga', as: 'velocidad', was: 'velocidad', ss: 'velocidad', cs: 'lanzar', ms: 'mover',
  crit: 'critico', cdb: 'critico', wcr: 'critico', dmg: 'dano', acc: 'precision', ll: 'absorber', ml: 'absorber', loh: 'absorber', lok: 'matar', reg: 'regenerar', mr: 'mana', rar: 'rareza', lvm: 'nivel', lvp: 'nivel', lva: 'nivel', ail: 'dolencia', imp: 'dolencia', cbl: 'sangre', nofrz: 'hielo',
};
export const iconoClave = (k: Clave): string => DE_CLAVE[k] ?? 'dano';
const POR_TEXTO: [RegExp, string][] = [
  [/rareza|rarity/, 'rareza'], [/absorci|leech/, 'absorber'], [/al matar|enemy killed|on kill/, 'matar'], [/regenera/, 'regenerar'], [/fuego|\bfire|ignite/, 'fuego'], [/hielo|congel|\bcold|freeze|frozen|chill/, 'hielo'], [/rayo|lightning|shock/, 'rayo'], [/caos|veneno|chaos|poison/, 'caos'], [/resistencia|resistance/, 'escudo'], [/espíritu|\bspirit/, 'espiritu'], [/escudo|energy shield/, 'escudo'], [/evasi/, 'evasion'], [/armadura|armour/, 'armadura'], [/frasco|cargas|flask|charges/, 'frasco'], [/viales|charms?\b/, 'vial'],
  [/maná|\bmana\b/, 'mana'], [/vida|\blife\b/, 'vida'], [/fuerza|strength/, 'fuerza'], [/destreza|dexterity/, 'destreza'], [/inteligencia|atributo|intelligence|attribute/, 'inteligencia'], [/crític|critical/, 'critico'], [/velocidad|speed/, 'velocidad'], [/precisi|accuracy/, 'precision'], [/habilidad|nivel|skills?\b|level/, 'gema'], [/dps|físico|daño|damage|physical/, 'dano'],
];
export const iconoTexto = (t: string): string => POR_TEXTO.find(([r]) => r.test(t.toLowerCase()))?.[1] ?? 'libro';
export const ICONO_CATEGORIA: Record<Categoria, string> = { bloqueo: 'bloqueo', supervivencia: 'escudo', habilidades: 'gemas', armas: 'dagas', detalles: 'nivel' };
const DE_CLASE: Record<ClaseObjeto, string> = { ring: 'anillo', amulet: 'amuleto', dagger: 'daga', weapon: 'arma', offhand: 'mano', helm: 'casco', body: 'pechera', gloves: 'guantes', boots: 'botas', belt: 'cinturon', flask: 'frasco', charm: 'vial', jewel: 'joya', gem: 'gema', other: 'objeto' };
const DE_RANURA: Record<Ranura, string> = { w1: 'daga', w2: 'daga', w3: 'daga', w4: 'daga', helm: 'casco', body: 'pechera', gloves: 'guantes', boots: 'botas', belt: 'cinturon', ring1: 'anillo', ring2: 'anillo', amulet: 'amuleto', flask1: 'frasco', flask2: 'frascomana', charm1: 'vial', charm2: 'vial', charm3: 'vial' };
export const iconoRanura = (r: Ranura): string => DE_RANURA[r];
const GEMAS: [RegExp, string][] = [
  [/dagger stab/i, 'punalada'], [/viper/i, 'vibora'], [/ethereal/i, 'cuchillos'], [/shroud/i, 'manto'], [/jagged/i, 'filo'], [/contagion/i, 'contagio'], [/whirling/i, 'giro'], [/plague/i, 'plaga'], [/herald of blood/i, 'sangre'], [/vortex/i, 'cuchillas'], [/bargain/i, 'pacto'], [/eclipse/i, 'eclipse'],
  [/remnant/i, 'runas'], [/blasphemy/i, 'maldicion'], [/ghost/i, 'fantasma'], [/batwing/i, 'murcielago'], [/trap/i, 'trampa'], [/bloodstalker/i, 'acechador'], [/beetle/i, 'escarabajo'], [/medallion/i, 'medallon'], [/blade of night/i, 'noche'], [/assault/i, 'asalto'], [/extraction/i, 'extraer'], [/duplicity/i, 'doble'],
  [/poison|comorbidity|affliction/i, 'dolencia'], [/magnified|concentrated/i, 'area'], [/brutality|heft|physical|dire/i, 'dano'], [/rage/i, 'furia'], [/culling|execute/i, 'ejecutar'], [/ricochet|fork/i, 'rebote'], [/wind|persistence|hourglass|ingenuity|inspiration/i, 'recarga'], [/life|soul|death|reprieve|rejuvenation/i, 'absorber'],
  [/retreat|hit and run|momentum|mobility/i, 'mover'], [/conceal|shades/i, 'manto'], [/clarity/i, 'mana'], [/tempo/i, 'lanzar'], [/maim|pin|deceleration/i, 'trampa'], [/close combat/i, 'daga'], [/longshot/i, 'precision'], [/chaos|profanity/i, 'caos'], [/durability|repulsion/i, 'escudo'],
];
const iconoGema = (n: string): string => GEMAS.find(([r]) => r.test(n))?.[1] ?? 'gema';

/** Una habilidad: su icono del juego si el perfil lo trae; si no, un símbolo de la app. */
export const Gema = ({ n, src, t }: { n: string; src: string | null; t: number }) => src ? <img class="gema-img" src={src} alt="" width={t} height={t} /> : <Icono n={iconoGema(n)} t={Math.round(t * 0.7)} />;

/** La letra del nivel. Con «?», falta un dato y puede valer más o menos. */
export const Letra = ({ n, duda, t = 30 }: { n: Nivel | null; duda?: boolean; t?: number }) => <span class={`letra l-${n ?? 'nada'}`} style={{ width: `${t}px` }} role="img" aria-label={n ? `Tier ${n}${duda ? ', con un dato sin calcular' : ''}` : 'Sin puntuar'}>{n ? <img src={`piezas/letra-${n}.webp`} alt="" /> : '·'}{duda && n && <sup>?</sup>}</span>;

// ---------- Objetos ----------
export type Imagen = (o: Objeto | null | undefined) => string | null;
export interface VistaEngarce { nombre: string; src: string | null }
/** Lo que pone la ventana principal: necesita el catálogo y la guía, que el panel no carga. */
export const EXTRA: { engarces(o: Objeto): { puestas: VistaEngarce[]; vacios: number; huecos: number | null }; sirve(k: Clave): boolean } = { engarces: () => ({ puestas: [], vacios: 0, huecos: null }), sirve: () => false };
/** Los huecos sobre la pieza, como en el juego: cada uno con su runa o vacío. */
export function Engarces({ o, t }: { o: Objeto; t: number }) {
  const { puestas, vacios } = EXTRA.engarces(o);
  if (!puestas.length && !vacios) return null;
  return <span class="engarces" style={{ '--e': `${t}px` }} role="img" aria-label={[...puestas.map(x => x.nombre), ...(vacios ? [`${vacios} ${vacios === 1 ? 'hueco vacío' : 'huecos vacíos'}`] : [])].join(', ')}>{puestas.map((x, i) => <span key={i} title={x.nombre}>{x.src ? <img src={x.src} alt="" /> : <Icono n="runas" t={Math.round(t * 0.6)} />}</span>)}{Array.from({ length: vacios }, (_, i) => <span key={`v${i}`} class="vacio-e" />)}</span>;
}
export function Mini({ o, img, ranura, t = 44 }: { o: Objeto | null; img: Imagen; ranura?: Ranura; t?: number }) {
  const src = img(o);
  return <span class={`mini r-${o?.rareza ?? 'nada'}`} style={{ width: `${t}px`, height: `${t}px` }} data-objeto={o?.id || undefined}>
    {src ? <img src={src} alt="" /> : <Icono n={o?.clase ? DE_CLASE[o.clase] : ranura ? DE_RANURA[ranura] : 'objeto'} t={Math.round(t * 0.62)} />}{o && t >= 58 && <Engarces o={o} t={Math.round(t * 0.3)} />}</span>;
}
const n = (x: number) => String(redondear(x, 2)).replace('.', ',');
const RAREZA: Record<string, string> = { normal: 'Normal', magic: 'Magic', rare: 'Rare', unique: 'Unique', currency: 'Currency', gem: 'Gem' };
function lineasDe(v: Valores): [Clave, string][] {
  return (Object.entries(v) as [Clave, number][]).filter(([, x]) => x).map(([k, x]) => [k, `${x > 0 ? '+' : ''}${n(x)}${ESTADISTICAS[k].u} ${nombreCifra(k)}`]);
}
/** La ficha de un objeto, con el mismo orden que la del juego. */
export function FichaObjeto({ o, img, pie }: { o: Objeto; img: Imagen; pie?: string }) {
  const p = o.props, src = img(o);
  const props: [string, string, string][] = [];
  if (p.phys) props.push(['fisico', 'Physical Damage', p.phys.map(n).join('-')]);
  if (p.ele) props.push(['fuego', 'Elemental Damage', p.ele.map(x => x.map(n).join('-')).join(', ')]);
  if (o.pdps != null) props.push(['dano', 'DPS físico', n(o.pdps)]);
  if (p.crit) props.push(['critico', 'Critical Hit Chance', `${n(p.crit)} %`]);
  if (p.aps) props.push(['velocidad', 'Attacks per Second', n(p.aps)]);
  if (p.ar) props.push(['armadura', 'Armour', n(p.ar)]);
  if (p.ev) props.push(['evasion', 'Evasion Rating', n(p.ev)]);
  if (p.es) props.push(['escudo', 'Energy Shield', n(p.es)]);
  const pide = ([['lvl', 'Level'], ['s', 'Str'], ['d', 'Dex'], ['i', 'Int']] as const).filter(([k]) => o.req[k] != null).map(([k, t]) => `${t} ${o.req[k]}`);
  const fijos = o.mods.filter(m => m.tipo === 'implícito' || m.tipo === 'runa'), resto = o.mods.filter(m => !fijos.includes(m));
  const Linea = ({ texto, k, build }: { texto: string; k: string; build?: boolean }) => <div class={`lin ${build ? 'de-build' : ''}`}><Icono n={k} t={15} c={`c-${k}`} /><span>{texto}</span>{build && <span class="marca-build" title="La busca tu build" aria-label="La busca tu build">◆</span>}</div>;
  const { puestas, vacios } = EXTRA.engarces(o);
  const mod = (m: Objeto['mods'][number]) => { const ks = Object.keys({ ...m.stats, ...m.locales }) as Clave[], k = ks[0]; return <Linea build={ks.some(EXTRA.sirve)} key={m.texto} texto={m.texto.replace(/ \((implícito|runa)\)$/, '')} k={k ? iconoClave(k) : iconoTexto(m.texto)} />; };
  return <div class={`objeto r-${o.rareza ?? 'normal'}`}>
    <header><b>{o.nombre || 'Sin nombre'}</b>{o.base && o.base !== o.nombre && <span>{o.base}</span>}</header>
    <div class="objeto-cuerpo">
      <div class="objeto-arriba">{src && <span class="objeto-i"><img src={src} alt="" /><Engarces o={o} t={26} /></span>}<div class="objeto-props">
        <div class="suave peq">{RAREZA[o.rareza ?? 'normal']}{o.calidad ? ` · calidad +${o.calidad} %` : ''}{o.ilvl ? ` · nivel de objeto ${o.ilvl}` : ''}</div>
        {props.map(([k, t, v]) => <div class="lin" key={t}><Icono n={k} t={15} c={`c-${k}`} /><span class="suave">{t}</span><b>{v}</b></div>)}
        {pide.length > 0 && <div class="suave peq">Requires {pide.join(', ')}</div>}</div></div>
      {(puestas.length > 0 || vacios > 0) && <div class="runas">{puestas.map((x, i) => <span key={i}>{x.src && <img src={x.src} alt="" />}{x.nombre}</span>)}{vacios > 0 && <span class="suave">{vacios === 1 ? '1 hueco vacío' : `${vacios} huecos vacíos`}</span>}</div>}
      {fijos.length > 0 && <div class="mods">{fijos.map(mod)}</div>}
      {resto.length > 0 && <div class="mods">{resto.map(mod)}</div>}
      {!o.mods.length && Object.keys(o.stats).length > 0 && <div class="mods">{lineasDe(o.stats).map(([k, t]) => <Linea key={k} texto={t} k={iconoClave(k)} />)}</div>}
      {!o.mods.length && !Object.keys(o.stats).length && <p class="suave peq">Solo conozco el nombre. Cópialo en el juego con Ctrl+Alt+C y valóralo para completarlo.</p>}
      {(pie ?? o.donde) && <div class="suave peq">{pie ?? o.donde}</div>}
    </div></div>;
}

// ---------- Ayuda al pasar el cursor ----------
/** Un solo globo para toda la app: lee `data-info="Título|texto|texto"` o `data-objeto="id"`. */
export function Globo({ p, img }: { p: Personaje | null; img: Imagen }) {
  const [en, setEn] = useState<{ r: DOMRect; info: string | null; objeto: string | null } | null>(null), caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let actual: Element | null = null;
    const ver = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('[data-info],[data-objeto]') as HTMLElement | null;
      if (el === actual) return;
      actual = el;
      setEn(el ? { r: el.getBoundingClientRect(), info: el.dataset.info ?? null, objeto: el.dataset.objeto ?? null } : null);
    };
    const fuera = () => { actual = null; setEn(null); };
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') fuera(); };
    document.addEventListener('pointerover', ver); document.addEventListener('focusin', ver); document.addEventListener('scroll', fuera, true); document.addEventListener('click', fuera); document.addEventListener('keydown', tecla); document.documentElement.addEventListener('pointerleave', fuera);
    return () => { document.removeEventListener('pointerover', ver); document.removeEventListener('focusin', ver); document.removeEventListener('scroll', fuera, true); document.removeEventListener('click', fuera); document.removeEventListener('keydown', tecla); document.documentElement.removeEventListener('pointerleave', fuera); };
  }, []);
  useLayoutEffect(() => {
    const c = caja.current; if (!c || !en) return;
    const { r } = en, w = c.offsetWidth, h = c.offsetHeight, m = 10;
    // Al lado si cabe; si no, debajo o encima. Nunca tapa lo que se señala si hay sitio.
    let x = r.right + m, y = r.top;
    if (!en.objeto || r.width > 320) { x = r.left + r.width / 2 - w / 2; y = r.bottom + m + h > innerHeight ? r.top - h - m : r.bottom + m; }
    else if (x + w > innerWidth - m) x = r.left - w - m;
    c.style.left = `${Math.max(m, Math.min(x, innerWidth - w - m))}px`; c.style.top = `${Math.max(m, Math.min(y, innerHeight - h - m))}px`; c.style.visibility = 'visible';
  }, [en]);
  const o = en?.objeto ? p?.objetos[en.objeto] : undefined;
  if (!en || (!o && !en.info)) return null;
  const [titulo, ...textos] = (en.info ?? '').split('|');
  return <div ref={caja} class={`globo-app ${o ? 'de-objeto' : ''}`} role="tooltip" style={{ visibility: 'hidden' }} key={`${en.r.x}/${en.r.y}`}>
    {o ? <FichaObjeto o={o} img={img} pie={RANURAS.some(r => p!.equipo[r] === o.id) ? 'Lo llevas puesto' : undefined} /> : <><b>{titulo}</b>{textos.filter(Boolean).map(t => <p key={t}>{t}</p>)}</>}</div>;
}

/** Barra de progreso con una marca opcional en el objetivo. */
export function Barra({ v, max, marca, c }: { v: number; max: number; marca?: number; c: string }) {
  return <span class="barra"><i class={`f-${c}`} style={{ width: `${Math.max(0, Math.min(100, 100 * v / (max || 1)))}%` }} />{marca !== undefined && marca < max && <em style={{ left: `${100 * marca / max}%` }} />}</span>;
}
export const Tecla = ({ children }: { children: string }) => <span class="teclas">{children.split('+').map(t => <kbd key={t}>{t}</kbd>)}</span>;
export const Titulo = ({ i, children, sub }: { i: string; children: preact.ComponentChildren; sub?: string }) => <div class="titulo"><span class="sello"><Icono n={i} t={22} /></span><div><h2>{children}</h2>{sub && <p class="suave">{sub}</p>}</div></div>;

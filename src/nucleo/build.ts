// Lectura de los archivos .build del Build Planner de PoE 2.
import { leerModificador, type Ambito, type Clave, type Valores } from './modificadores.ts';
import { RANURAS, type Ranura } from './personaje.ts';

export interface LineaGuia { texto: string; valores: Valores; conocida: boolean }
export interface PiezaGuia { base: string; unico: string | null; nivelMin: number; lineas: LineaGuia[]; notas: string[] }
export interface SoporteGuia { id: string; nombre: string }
export interface HabilidadGuia { id: string; nombre: string; nivelMin: number; soportes: SoporteGuia[] }
export interface PasivaGuia { id: string; set: 0 | 1 | 2 }
export interface Etapa {
  id: string; nombre: string; autor: string; enlace: string | null; ascendencia: string;
  desde: number; hasta: number; probada: boolean;
  equipo: Partial<Record<Ranura, PiezaGuia>>;
  habilidades: HabilidadGuia[];
  pasivas: PasivaGuia[];
  avisos: string[];
}

const RANURA_BUILD: Record<string, Ranura[]> = {
  Weapon1: ['w1'], Offhand1: ['w2'], Weapon2: ['w3'], Offhand2: ['w4'], Helm1: ['helm'], BodyArmour1: ['body'], Gloves1: ['gloves'], Boots1: ['boots'],
  Belt1: ['belt'], Ring1: ['ring1'], Ring2: ['ring2'], Amulet1: ['amulet'], Flask1: ['flask1', 'flask2'], Charm1: ['charm1', 'charm2', 'charm3'],
};
const AMBITO: Partial<Record<Ranura, Ambito>> = { w1: 'arma', w2: 'arma', w3: 'arma', w4: 'arma', helm: 'armadura', body: 'armadura', gloves: 'armadura', boots: 'armadura' };

const ESPECIALES: Record<string, string> = {
  PlayerDefaultDaggerDagger: 'Dagger Stab', UulNetolsEmbrace: "Uul-Netol's Embrace", KhatalsRejuvenation: "Khatal's Rejuvenation",
};
/** El archivo solo trae identificadores; el nombre se deduce de ellos. */
export function nombreGema(id: string): string {
  let n = (id.split('/').at(-1) ?? id).replace(/^(SkillGem|SupportGem)/, '');
  const especial = ESPECIALES[n];
  if (especial) return especial;
  let grado = '';
  const m = n.match(/^(.+[a-z])(Two|Three|Four|Five)$/);
  if (m) { n = m[1]!; grado = { Two: ' II', Three: ' III', Four: ' IV', Five: ' V' }[m[2]!]!; }
  return n.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\b(Of|The|And)\b/g, s => s.toLowerCase()).replace(/^./, s => s.toUpperCase()) + grado;
}

function rango(nombre: string): { desde: number; hasta: number } {
  const m = nombre.match(/(?:lvl|level|nivel)\.?\s*(\d+)\s*(?:-|a|to)\s*(\d+|maps|mapas)/i);
  if (m) return { desde: Number(m[1]), hasta: /\d/.test(m[2]!) ? Number(m[2]) : 64 };
  if (/start|inicio|leveling/i.test(nombre)) return { desde: 1, hasta: 21 };
  return { desde: 65, hasta: 100 };
}
type Dic = Record<string, unknown>;
const dic = (x: unknown): Dic => (x && typeof x === 'object' && !Array.isArray(x) ? x as Dic : {});
const lista = (x: unknown, max = 2000): Dic[] => (Array.isArray(x) ? x.slice(0, max).map(dic) : []);
const txt = (x: unknown, max = 4000): string => (typeof x === 'string' ? x.slice(0, max) : '');
const nivelMin = (x: unknown): number => (Array.isArray(x) && typeof x[0] === 'number' ? x[0] : 1);

export function leerBuild(json: string, archivo = ''): Etapa {
  if (json.length > 2_000_000) throw new Error('El archivo es demasiado grande para ser una build.');
  let b: Dic;
  try { b = dic(JSON.parse(json.replace(/^\uFEFF/, ''))); } catch { throw new Error('No es un archivo .build válido.'); }
  if (!Array.isArray(b.passives) && !Array.isArray(b.skills) && !Array.isArray(b.inventory_slots)) throw new Error('El archivo no contiene equipo, habilidades ni pasivas.');
  const nombre = (txt(b.name, 200) || archivo.replace(/\.build$/i, '') || 'Build sin nombre').replace(/^[^\p{L}\p{N}[(]+/u, '').replace(/\s*-?\s*$/, '');
  const enlace = txt(b.link, 500);
  const e: Etapa = { id: nombre.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-'), nombre, autor: txt(b.author, 100), enlace: /^https:\/\//i.test(enlace) ? enlace : null,
    ascendencia: txt(b.ascendancy, 60), ...rango(nombre), probada: !/un-?tested|sin probar/i.test(nombre), equipo: {}, habilidades: [], pasivas: [], avisos: [] };
  if (!e.probada) e.avisos.push('El autor marca esta etapa como no probada.');

  for (const s of lista(b.inventory_slots, 100)) {
    const ranura = RANURA_BUILD[txt(s.inventory_id)]?.[typeof s.slot_x === 'number' ? s.slot_x : 0];
    if (!ranura) { e.avisos.push(`Ranura no reconocida: ${txt(s.inventory_id, 60) || 'sin nombre'}.`); continue; }
    const pieza: PiezaGuia = { base: '', unico: txt(s.unique_name, 120) || null, nivelMin: nivelMin(s.level_interval), lineas: [], notas: [] };
    for (const [i, l] of txt(s.additional_text).split('\n').map(x => x.trim()).entries()) {
      if (!l) continue;
      const num = l.match(/^\d+\.\s+(.+)$/);
      if (num) {
        const mod = leerModificador(num[1]!, AMBITO[ranura] ?? 'global');
        const valores = { ...mod.stats, ...mod.locales };
        pieza.lineas.push({ texto: num[1]!, valores, conocida: mod.conocido && Object.keys(valores).length > 0 });
      } else if (i === 0) pieza.base = l; else pieza.notas.push(l);
    }
    if (!pieza.base) pieza.base = pieza.unico ?? 'Sin base indicada';
    e.equipo[ranura] = pieza;
  }
  for (const s of lista(b.skills, 100)) {
    const id = txt(s.id, 200);
    if (!id) continue;
    e.habilidades.push({ id, nombre: nombreGema(id), nivelMin: nivelMin(s.level_interval), soportes: lista(s.support_skills, 20).map(x => txt(x.id, 200)).filter(Boolean).map(x => ({ id: x, nombre: nombreGema(x) })) });
  }
  const vistas = new Set<string>();
  let repetidas = 0;
  for (const p of lista(b.passives)) {
    const id = txt(p.id, 120);
    if (!id) continue;
    if (vistas.has(id)) { repetidas++; continue; }
    vistas.add(id);
    e.pasivas.push({ id, set: p.weapon_set === 1 ? 1 : p.weapon_set === 2 ? 2 : 0 });
  }
  if (repetidas) e.avisos.push(`${repetidas} pasivas aparecen repetidas en el archivo; cada una se cuenta una vez.`);
  const sinLeer = RANURAS.flatMap(r => e.equipo[r]?.lineas.filter(l => !l.conocida).map(l => l.texto) ?? []);
  if (sinLeer.length) e.avisos.push(`Líneas que la app no sabe comparar: ${[...new Set(sinLeer)].join(' · ')}`);
  return e;
}

/** Ordena por nivel; entre etapas de mapas, la básica va antes que las caras y las no probadas al final. */
export function ordenar(etapas: Etapa[]): Etapa[] {
  const peso = (e: Etapa) => e.desde * 10 + (e.probada ? 0 : 5) + (/overkill|budget/i.test(e.nombre) ? 2 : 0);
  return [...etapas].sort((a, b) => peso(a) - peso(b) || a.nombre.localeCompare(b.nombre));
}
export function etapaParaNivel(etapas: Etapa[], nivel: number): Etapa | null {
  const o = ordenar(etapas);
  return o.find(e => nivel >= e.desde && nivel <= e.hasta) ?? o.filter(e => e.desde <= nivel).at(0) ?? o[0] ?? null;
}
export const clavesDe = (v: Valores): Clave[] => Object.keys(v) as Clave[];

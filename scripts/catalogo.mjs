// Genera src/datos/catalogo.json: bases, prefijos y sufijos con sus grados, únicos y zonas.
// Uso: npm run catalogo
// Las versiones están fijadas por commit y cada fuente se comprueba con SHA-256. El resultado no se
// sube al repositorio: el código de las dos fuentes es MIT, pero los datos del juego son de GGG.
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { leerModificador } from '../src/nucleo/modificadores.ts';

const VERSION = '1.0.1', FECHA = '2027-01-01';
const REPOE = '2f27d8a1646f35eb5160a4469fecce9e4214fd35'; // «Version 1.0.1.2.3», 1 ene 2027
const POB = 'fcd1c1804309f949c2f6d117757f3b172666729e';   // Path of Building PoE2, 1 ene 2027
const SHA = {
  repoe: 'a14cd0ca92b261c35108b5a576adfc2dcfcb2aee3a46c9cc61da10030e863e94',
  pob: 'ac2e87fea199827da131ed37f0ffa8321899544e1e4f31506ddace6a5a0ed2f7',
};
const ARMAS = ['axe', 'bow', 'claw', 'crossbow', 'dagger', 'flail', 'mace', 'quarterstaff', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'traptool', 'wand'];
const UNICOS = [...ARMAS, 'amulet', 'belt', 'body', 'boots', 'buckler', 'crestshield', 'flask', 'focus', 'gloves', 'helmet', 'quiver', 'ring', 'targe', 'towershield'];
// De aquí sale el número con el que el mercado oficial conoce cada afijo.
const MODS = ['ModItem', 'ModFlask', 'ModCharm'];
const RUNAS = 'ModRunes';

async function bajar(nombre, url, rutas) {
  const textos = await Promise.all(rutas.map(async r => {
    const x = await fetch(url + r, { signal: AbortSignal.timeout(180_000) });
    if (!x.ok) throw new Error(`No se pudo descargar ${r}: ${x.status}`);
    return x.text();
  }));
  const h = createHash('sha256');
  for (const t of textos) h.update(t);
  const suma = h.digest('hex');
  if (suma !== SHA[nombre]) throw new Error(`Los datos de ${nombre} no son los esperados.\n  esperado ${SHA[nombre]}\n  recibido ${suma}`);
  return textos;
}
const [[...json], lua] = await Promise.all([
  bajar('repoe', `https://raw.githubusercontent.com/repoe-fork/poe2/${REPOE}/data/`,
    ['base_items.json', 'Spanish/base_items.json', 'mods.json', 'Spanish/mods.json', 'mods_by_base.json', 'item_classes.json', 'Spanish/item_classes.json', 'uniques.json', 'Spanish/uniques.json', 'world_areas.json', 'Spanish/world_areas.json']),
  bajar('pob', `https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/${POB}/src/Data/`, [...ARMAS.map(a => `Bases/${a}.lua`), ...UNICOS.map(u => `Uniques/${u}.lua`), ...MODS.map(m => `${m}.lua`), `${RUNAS}.lua`]),
]);
const [bases, basesEs, mods, modsEs, porBase, clases, clasesEs, unicos, unicosEs, zonas, zonasEs] = json.map(t => JSON.parse(t));
const luaBases = lua.slice(0, ARMAS.length), luaUnicos = lua.slice(ARMAS.length, ARMAS.length + UNICOS.length), luaMods = lua.slice(-MODS.length - 1, -1), luaRunas = lua.at(-1);

// «[Clave|texto]» y «[texto]» → texto; «<if:MS>{malvado}<elif:…» → primera forma.
const limpio = s => s == null ? null : s.replace(/<if:\w+>\{([^}]*)\}(?:<(?:elif:\w+|else)>\{[^}]*\})*/g, '$1').replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1').replace(/ +/g, ' ').trim();
const CLASE = {
  Ring: 'ring', Amulet: 'amulet', Belt: 'belt', Helmet: 'helm', 'Body Armour': 'body', Gloves: 'gloves', Boots: 'boots', Dagger: 'dagger',
  TowerShield: 'offhand', CrestShield: 'offhand', Targe: 'offhand', Buckler: 'offhand', Focus: 'offhand', Quiver: 'offhand',
  LifeFlask: 'flask', ManaFlask: 'flask', UtilityFlask: 'charm',
  ...Object.fromEntries(['Two Hand Sword', 'One Hand Sword', 'One Hand Axe', 'Two Hand Axe', 'One Hand Mace', 'Two Hand Mace', 'Spear', 'Claw', 'Warstaff', 'Flail', 'Wand', 'Staff', 'Bow', 'Crossbow', 'Sceptre', 'TrapTool', 'Talisman'].map(c => [c, 'weapon'])),
};
const ambitoDe = c => c === 'dagger' || c === 'weapon' ? 'arma' : ['helm', 'body', 'gloves', 'boots', 'offhand'].includes(c) ? 'armadura' : 'global';

// ---------- Textos ----------
const RANGO = /\((-?[\d.]+)-(-?[\d.]+)\)|(?<![\w.(])(\d+(?:\.\d+)?)/g;
const rangosDe = t => [...t.matchAll(RANGO)].map(m => m[1] !== undefined ? [Number(m[1]), Number(m[2])] : [Number(m[3]), Number(m[3])]);
const clavesDe = (t, ambito) => [...new Set(t.split('\n').flatMap(l => {
  const m = leerModificador(l.replace(/\((-?[\d.]+)-(-?[\d.]+)\)/g, '$1'), ambito);
  return m.conocido ? [...Object.keys(m.locales), ...Object.keys(m.stats)] : [null];
}))];
// Plantillas inglés → español sacadas de los propios modificadores. Solo si los números salen en el mismo orden.
const plantilla = t => t.replace(RANGO, '#');
const aEspañol = new Map(), ambiguas = new Set();
for (const [id, m] of Object.entries(mods)) {
  const en = limpio(m.text)?.split('\n'), es = limpio(modsEs[id]?.text)?.split('\n');
  if (!en || !es || en.length !== es.length) continue;
  en.forEach((l, i) => {
    if (JSON.stringify(rangosDe(l)) !== JSON.stringify(rangosDe(es[i]))) return;
    const k = plantilla(l), v = plantilla(es[i]);
    if (aEspañol.has(k) && aEspañol.get(k) !== v) ambiguas.add(k); else aEspañol.set(k, v);
  });
}
const traducir = l => {
  const k = plantilla(l), v = aEspañol.get(k);
  if (!v || ambiguas.has(k)) return null;
  const n = [...l.matchAll(RANGO)].map(m => m[0]);
  let i = 0;
  return v.replace(/#/g, () => n[i++] ?? '#');
};

// ---------- Imágenes ----------
// Ruta de la imagen en los archivos del juego, sin extensión. Aquí solo va la ruta: la imagen es de GGG y no se sube al repositorio.
const arteDe = x => x?.visual_identity?.dds_file?.match(/^(Art\/[\w\/ .-]+)\.dds$/)?.[1] ?? null;
const arteUnico = new Map();
for (const u of Object.values(unicos)) if (arteDe(u) && (!arteUnico.has(u.name) || !u.is_alternate_art && !u.renamed_version)) arteUnico.set(u.name, arteUnico.get(u.name) ?? arteDe(u));
const gemas = {};
for (const b of Object.values(bases)) if (/^(Active|Support|Meta) Skill Gem$/.test(b.item_class) && arteDe(b) && !/\[(DNT|UNUSED)/.test(b.name)) gemas[b.name] ??= arteDe(b);

// Divisas, runas, gemas y fragmentos: del nombre en español al inglés, que es el que llevan los precios.
const otros = {};
for (const [id, b] of Object.entries(bases)) { const es = basesEs[id]?.name; if (/Currency|SoulCore|Omen|Skill Gem|Uncut\w+Stackable|PinnacleKey|VaultKey|Fragment|Logbook|Breachstone|Incubator/.test(b.item_class) && !/_OLD$/.test(b.item_class) && es && es !== b.name && !/\[(DNT|UNUSED)/.test(b.name)) otros[es] ??= b.name; }

// ---------- Mercado ----------
const sinTirada = t => t.replace(RANGO, '#').replace(/\+#/g, '#');
const enMercado = new Map(luaMods.flatMap(t => [...t.matchAll(/^\t\["([^"]+)"\] = (\{.*)$/gm)]).map(([, id, resto]) =>
  [id, new Map([...resto.matchAll(/\[(\d+)\] = \{ ((?:"(?:[^"\\]|\\.)*",? ?)+)\}/g)].flatMap(m => [...m[2].matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(x => [sinTirada(x[1]), `explicit.stat_${m[1]}`])))]));
/** Un identificador por línea del afijo; null si el mercado no lo tiene o no se reconoce. */
const mercadoDe = (id, en) => en.split('\n').map(l => enMercado.get(id)?.get(sinTirada(l)) ?? null);

// ---------- Afijos ----------
const afijos = [], indice = new Map(), grupos = [], grupoDe = {};
for (const [clase, juegos] of Object.entries(porBase)) for (const juego of Object.values(juegos)) {
  const c = juego.bases.map(b => CLASE[bases[b]?.item_class]).find(Boolean);
  if (!c) continue;
  const ambito = ambitoDe(c), suyos = [];
  for (const [campo, tipo] of [['prefix', 'prefijo'], ['suffix', 'sufijo']]) for (const [grupo, lista] of Object.entries(juego.mods[campo] ?? {})) {
    // Un mismo grupo puede mezclar modificadores distintos que no conviven: cada uno lleva sus propios grados.
    const familias = new Map();
    for (const id of Object.keys(lista)) {
      const m = mods[id];
      if (!m?.text || m.is_essence_only) continue;
      const k = m.stats.map(s => s.id).join('+');
      (familias.get(k) ?? familias.set(k, []).get(k)).push(id);
    }
    for (const ids of familias.values()) {
      ids.sort((a, b) => mods[b].required_level - mods[a].required_level || (mods[b].stats[0]?.max ?? 0) - (mods[a].stats[0]?.max ?? 0));
      const clave = `${ambito}|${tipo}|${ids.join()}`;
      let i = indice.get(clave);
      if (i === undefined) {
        i = afijos.length; indice.set(clave, i);
        afijos.push({ id: `${ids.at(-1)}:${ids.length}:${ambito}`, tipo, grupo, mercado: mercadoDe(ids.at(-1), limpio(mods[ids.at(-1)].text)), tiers: ids.map((id, n) => {
          const en = limpio(mods[id].text);
          return { t: n + 1, nivel: mods[id].required_level, nombre: limpio(modsEs[id]?.name) || null, en, es: limpio(modsEs[id]?.text), rangos: rangosDe(en), claves: clavesDe(en, ambito) };
        }) });
      }
      suyos.push(i);
    }
  }
  const g = grupos.push(suyos) - 1;
  for (const b of juego.bases) grupoDe[b] = g;
}

// ---------- Bases ----------
const elemental = {};
for (const t of luaBases) for (const m of t.matchAll(/itemBases\["([^"]+)"\] = \{([\s\S]*?)\n\}/g)) {
  const e = ['Fire', 'Cold', 'Lightning', 'Chaos'].flatMap(x => { const r = m[2].match(new RegExp(`${x}Min = ([\\d.]+), ${x}Max = ([\\d.]+)`)); return r ? [[Number(r[1]), Number(r[2])]] : []; });
  if (e.length) elemental[m[1]] = e;
}
const salidaBases = [];
for (const [id, b] of Object.entries(bases)) {
  const clase = CLASE[b.item_class], es = basesEs[id];
  if (!clase || b.release_state !== 'released' || b.tags.includes('not_for_sale') || b.tags.includes('demigods') || /\[(DNT|UNUSED)/.test(b.name) || grupoDe[id] === undefined) continue;
  const p = b.properties, r = b.requirements, props = {};
  if (p.physical_damage_max) props.phys = [p.physical_damage_min, p.physical_damage_max];
  if (elemental[id]) props.ele = elemental[id];
  if (p.critical_strike_chance) props.crit = p.critical_strike_chance / 100;
  if (p.attack_time) props.aps = Math.round(100_000 / p.attack_time) / 100;
  for (const [k, o] of [['ar', 'armour'], ['ev', 'evasion'], ['es', 'energy_shield']]) if (p[o]?.max) props[k] = p[o].max;
  const textos = (x, y) => b.implicits.flatMap(i => limpio(x[i]?.text)?.split('\n') ?? (limpio(y[i]?.text) ? [''] : []));
  salidaBases.push({
    id, en: b.name, es: es?.name ?? null, clase, tipo: clases[b.item_class].name, tipoEs: clasesEs[b.item_class]?.name ?? null, nivel: r?.level ?? b.drop_level, cae: b.drop_level,
    req: { s: r?.strength || null, d: r?.dexterity || null, i: r?.intelligence || null }, props, implicitos: textos(mods, mods), implicitosEs: textos(modsEs, mods),
    etiquetas: b.tags.filter(t => t !== 'default'), grupo: grupoDe[id], arte: arteDe(b),
  });
}

// ---------- Únicos ----------
const porNombre = new Map(salidaBases.map(b => [b.en, b]));
const nombreEs = new Map(Object.entries(unicos).map(([k, u]) => [u.name, unicosEs[k]?.name ?? null]));
const zonaEs = new Map(Object.entries(zonas).map(([k, z]) => [z.name, zonasEs[k]?.name]));
const salidaUnicos = [], sinBase = [];
for (const t of luaUnicos) for (const [, cuerpo] of t.matchAll(/\[\[\n?([\s\S]*?)\]\]/g)) {
  const ls = cuerpo.split('\n').map(l => l.trim()).filter(Boolean), en = ls[0];
  const u = { en, es: nombreEs.get(en) || null, base: '', nivel: 0, lineas: [], lineasEs: [], origen: null, obtenible: true, variantes: false, arte: arteUnico.get(en) ?? null };
  const listas = { variant: [], version: [] };
  let quedan = 0;
  const resto = [];
  for (const l of ls.slice(1)) {
    let m;
    if ((m = l.match(/^(Variant|Version): (.+)$/))) listas[m[1].toLowerCase()].push(m[2]);
    else if ((m = l.match(/^Implicits: (\d+)$/))) { quedan = Number(m[1]); resto.push(null); }
    else if ((m = l.match(/^Requires Level (\d+)/))) u.nivel = Number(m[1]);
    else if ((m = l.match(/^Source: (.+)$/))) {
      const s = m[1].replace(/\w+\{([^}]*)\}/g, '$1');
      if (/no longer obtainable/i.test(s)) u.obtenible = false;
      const d = s.match(/^Drops from (.+?)(?: in (.+))?$/), a = s.match(/^Drops in Act (\d)$/);
      u.origen = d ? `Lo suelta ${d[1]}${d[2] ? ` en ${zonaEs.get(d[2]) ?? d[2]}` : ''}` : a ? `Cae en el acto ${a[1]}` : null;
    } else if (/^(League|Limited to|Radius|Has Alt Variant|Allow Duplicate Variants|Selected|Item Level|LevelReq|Sockets|Quality|Crafted|Prefix|Suffix|Corrupted|Unreleased|Upgrade)\b.*:?/.test(l) && !/^\{/.test(l)) { if (/^League/.test(l)) continue; } else resto.push(l);
  }
  // La variante vigente: la que se llama «Current» o la primera que no es de un parche anterior.
  const vigente = xs => { const i = xs.indexOf('Current'); return (i >= 0 ? i : Math.max(0, xs.findIndex(x => !/Pre \d/.test(x)))) + 1; };
  u.variantes = listas.variant.filter(x => !/Pre \d/.test(x)).length > 1;
  const v = vigente(listas.variant), w = vigente(listas.version);
  let contando = false;
  for (let l of resto) {
    if (l === null) { contando = true; continue; }
    const implicito = contando && quedan-- > 0;
    const mv = l.match(/\{variant:([\d,]+)\}/), mw = l.match(/\{version:([\d,]+)\}/);
    if (mv && !mv[1].split(',').includes(String(v)) || mw && !mw[1].split(',').includes(String(w)) || implicito) continue;
    l = l.replace(/\{[^}]*\}/g, '').trim();
    // La primera línea vigente es la base; algunos únicos la han cambiado entre parches.
    if (!u.base) { u.base = l; continue; }
    if (l) { u.lineas.push(l); u.lineasEs.push(traducir(l)); }
  }
  if (!porNombre.has(u.base)) { sinBase.push(`${en} (${u.base})`); continue; }
  u.nivel ||= porNombre.get(u.base).nivel;
  salidaUnicos.push(u);
}

// ---------- Runas y núcleos ----------
// Qué da cada una según la pieza en la que va. Sirve para reconocerlas por su línea: el juego no copia su nombre.
const engarzables = new Map(Object.entries(bases).filter(([, b]) => b.item_class === 'SoulCore' && arteDe(b)).map(([id, b]) => [b.name, { es: basesEs[id]?.name ?? null, arte: arteDe(b) }]));
const salidaRunas = [];
for (const [, en, cuerpo] of luaRunas.matchAll(/^\t\["((?:[^"\\]|\\.)+)"\] = \{\n([\s\S]*?)^\t\},/gm)) {
  const suya = engarzables.get(en);
  if (!suya) continue;
  const da = {};
  for (const [, sitio, dentro] of cuerpo.matchAll(/^\t\t\["([^"]+)"\] = \{\n([\s\S]*?)^\t\t\},/gm)) da[sitio] = [...dentro.matchAll(/^\t{4}"((?:[^"\\]|\\.)*)",$/gm)].map(m => ({ en: limpio(m[1]), es: traducir(limpio(m[1])) }));
  salidaRunas.push({ en, es: suya.es, arte: suya.arte, da });
}

// ---------- Zonas de la campaña ----------
const salidaZonas = [], vistas = new Set();
for (const [id, z] of Object.entries(zonas)) {
  if (!/^G\d/.test(id) || z.is_town || z.area_level < 2 && id !== 'G1_1' || /DNT|UNUSED/.test(z.name) || /WorldMap|Airlock/.test(id) || /^(The )?Trial of/.test(z.name) || vistas.has(z.act + z.name)) continue;
  vistas.add(z.act + z.name);
  salidaZonas.push({ id, nombre: zonasEs[id]?.name ?? z.name, en: z.name, acto: z.act, nivel: z.area_level, punto: z.has_waypoint });
}

const catalogo = {
  version: VERSION, fecha: FECHA,
  fuentes: [
    { nombre: 'RePoE (repoe-fork/poe2)', url: `https://github.com/repoe-fork/poe2/tree/${REPOE}`, licencia: 'MIT; datos del juego © Grinding Gear Games', aporta: 'Bases, prefijos, sufijos, zonas, textos en español y la ruta de cada imagen' },
    { nombre: 'Path of Building PoE2', url: `https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/tree/${POB}`, licencia: 'MIT; datos del juego © Grinding Gear Games', aporta: 'Objetos únicos, daño elemental de las bases y número de cada afijo en el mercado' },
  ],
  bases: salidaBases, afijos, grupos, unicos: salidaUnicos, zonas: salidaZonas, gemas, otros, runas: salidaRunas,
};
await writeFile(new URL('../src/datos/catalogo.json', import.meta.url), JSON.stringify(catalogo));
const lineas = salidaUnicos.flatMap(u => u.lineasEs);
console.log(`Catálogo ${VERSION}: ${salidaBases.length} bases, ${afijos.length} familias de afijos con ${afijos.reduce((a, x) => a + x.tiers.length, 0)} grados, ${salidaUnicos.length} únicos (${Math.round(100 * lineas.filter(Boolean).length / lineas.length)} % de líneas en español) ${salidaRunas.length} runas y núcleos, y ${salidaZonas.length} zonas.`);
if (sinBase.length) console.log(`Únicos omitidos porque su base no está en la fuente: ${sinBase.join(', ')}`);

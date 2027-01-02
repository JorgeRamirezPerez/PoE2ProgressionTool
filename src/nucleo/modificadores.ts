// Lectura de líneas de modificador en español e inglés. Todo texto es dato, nunca código.

export const ESTADISTICAS = {
  f: { en: 'Fire Resistance', es: 'Resistencia al fuego', u: '%' }, c: { en: 'Cold Resistance', es: 'Resistencia al hielo', u: '%' },
  l: { en: 'Lightning Resistance', es: 'Resistencia al rayo', u: '%' }, x: { en: 'Chaos Resistance', es: 'Resistencia al caos', u: '%' },
  hp: { en: 'Life', es: 'Vida', u: '' }, m: { en: 'Mana', es: 'Maná', u: '' }, es: { en: 'Energy Shield', es: 'Escudo de energía', u: '' },
  ev: { en: 'Evasion', es: 'Evasión', u: '' }, ar: { en: 'Armour', es: 'Armadura', u: '' },
  s: { en: 'Strength', es: 'Fuerza', u: '' }, d: { en: 'Dexterity', es: 'Destreza', u: '' }, i: { en: 'Intelligence', es: 'Inteligencia', u: '' },
  spr: { en: 'Spirit', es: 'Espíritu', u: '' },
  lo: { en: 'Physical Damage to Attacks, min.', es: 'Físico añadido a ataques (mín.)', u: '' }, hi: { en: 'Physical Damage to Attacks, max.', es: 'Físico añadido a ataques (máx.)', u: '' },
  as: { en: 'Attack Speed', es: 'Velocidad de ataque', u: '%' }, ss: { en: 'Skill Speed', es: 'Velocidad de habilidades', u: '%' },
  cs: { en: 'Cast Speed', es: 'Velocidad de lanzamiento', u: '%' }, ms: { en: 'Movement Speed', es: 'Velocidad de movimiento', u: '%' },
  crit: { en: 'Critical Hit Chance', es: 'Probabilidad de crítico', u: '%' }, cdb: { en: 'Critical Damage Bonus', es: 'Daño crítico', u: '%' },
  dmg: { en: 'Increased Damage', es: 'Daño aumentado', u: '%' }, acc: { en: 'Accuracy', es: 'Precisión', u: '' },
  ll: { en: 'Life Leech', es: 'Absorción de vida', u: '%' }, ml: { en: 'Mana Leech', es: 'Absorción de maná', u: '%' },
  loh: { en: 'Life per Enemy Hit', es: 'Vida por impacto', u: '' }, lok: { en: 'Life per Enemy Killed', es: 'Vida al matar', u: '' },
  reg: { en: 'Life Regeneration', es: 'Regeneración de vida', u: '/s' }, mr: { en: 'Mana Regeneration', es: 'Regeneración de maná', u: '%' },
  rar: { en: 'Item Rarity', es: 'Rareza de objetos', u: '%' },
  lvm: { en: 'Level of Melee Skills', es: 'Nivel de habilidades cuerpo a cuerpo', u: '' }, lvp: { en: 'Level of Projectile Skills', es: 'Nivel de habilidades de proyectil', u: '' },
  lva: { en: 'Level of Attack Skills', es: 'Nivel de habilidades de ataque', u: '' },
  ail: { en: 'Magnitude of Damaging Ailments', es: 'Magnitud de dolencias con daño', u: '%' }, defl: { en: 'Deflection', es: 'Desvío según evasión', u: '%' },
  imp: { en: 'Maximum Impales', es: 'Empalamientos máximos', u: '' }, cbl: { en: 'Corrupted Blood', es: 'Sangre corrupta al emboscar', u: '%' },
  nofrz: { en: 'Cannot be Frozen', es: 'Inmune a congelación', u: '' },
  // Locales: el juego ya los incluye en las cifras de la ficha de la pieza.
  ipd: { en: 'Weapon Physical Damage', es: 'Daño físico del arma', u: '%' }, wlo: { en: 'Weapon Physical Damage, min.', es: 'Físico añadido al arma (mín.)', u: '' },
  whi: { en: 'Weapon Physical Damage, max.', es: 'Físico añadido al arma (máx.)', u: '' }, was: { en: 'Weapon Attack Speed', es: 'Velocidad de ataque del arma', u: '%' },
  wcr: { en: 'Weapon Critical Hit Chance', es: 'Crítico del arma', u: '%' },
  les: { en: 'Item Energy Shield', es: 'Escudo añadido a la pieza', u: '' }, lev: { en: 'Item Evasion', es: 'Evasión añadida a la pieza', u: '' },
  lar: { en: 'Item Armour', es: 'Armadura añadida a la pieza', u: '' }, def: { en: 'Item Defences', es: 'Defensas de la pieza', u: '%' },
} as const;

export type Clave = keyof typeof ESTADISTICAS;
/** Como sale en el juego en inglés, con el español al lado. */
export const nombreCifra = (k: Clave): string => `${ESTADISTICAS[k].en} (${ESTADISTICAS[k].es.toLowerCase()})`;
export type Valores = Partial<Record<Clave, number>>;
const esClave = (k: string): k is Clave => Object.hasOwn(ESTADISTICAS, k);

export type TipoMod = 'explícito' | 'implícito' | 'runa' | 'prefijo' | 'sufijo' | 'único' | 'otro';
export interface Modificador {
  texto: string;
  stats: Valores;     // se suman al personaje
  locales: Valores;   // ya incluidos en la ficha de la pieza
  conocido: boolean;
  tipo: TipoMod;
  grado: number | null;
}
export type Ambito = 'arma' | 'armadura' | 'global';

const NUM = '([+-]?\\d+(?:[.,]\\d+)?)(?:\\([^)]*\\))?';
const rx = (s: string) => new RegExp('^' + s.replace(/#/g, NUM), 'i');
type Regla = [RegExp, (a: number, b: number) => [Clave, number][]];
const r = (s: string, ...claves: Clave[]): Regla => [rx(s), a => claves.map(k => [k, a])];
const par = (s: string, lo: Clave, hi: Clave): Regla => [rx(s), (a, b) => [[lo, a], [hi, b]]];

const LOCALES_ARMA: Regla[] = [
  par('agrega de # a # de daño físico$', 'wlo', 'whi'), par('adds # to # physical damage$', 'wlo', 'whi'),
  r('daño físico aumentado un # ?%', 'ipd'), r('# ?% increased physical damage$', 'ipd'),
  r('velocidad de ataque aumentada un # ?%', 'was'), r('# ?% increased attack speed$', 'was'),
  r('probabilidad de impacto crítico aumentada un # ?%', 'wcr'), r('# ?% increased critical hit chance$', 'wcr'),
  // Daño elemental añadido al arma: está en la ficha; no tiene clave propia.
  [/^agrega de .* de daño (de fuego|de hielo|de rayo|de caos)$/i, () => []],
  [/^adds .* (fire|cold|lightning|chaos) damage$/i, () => []],
  [/^\+?[\d.,]+(?:\([^)]*\))? ?% (a la probabilidad de impacto crítico|to critical hit chance)$/i, () => []],
];
const LOCALES_ARMADURA: Regla[] = [
  r('# al escudo de energía máximo$', 'les'), r('# to maximum energy shield$', 'les'),
  r('# a la evasión$', 'lev'), r('# to evasion rating$', 'lev'),
  r('# a la armadura$', 'lar'), r('# to armour$', 'lar'),
  r('(?:armadura|evasión|escudo de energía)(?:(?:,| y) (?:armadura|evasión|escudo de energía))* aumentad[oa]s? un # ?%$', 'def'),
  r('# ?% increased (?:armour|evasion rating|evasion|energy shield)(?:(?:,| and) (?:armour|evasion|energy shield))*$', 'def'),
];
const GLOBALES: Regla[] = [
  r('# ?% a todas las resistencias elementales', 'f', 'c', 'l'), r('# ?% to all elemental resistances', 'f', 'c', 'l'),
  r('# ?% a la resistencia al fuego y al hielo', 'f', 'c'), r('# ?% a la resistencia al fuego y al rayo', 'f', 'l'),
  r('# ?% a la resistencia al hielo y al rayo', 'c', 'l'),
  r('# ?% a la resistencia al fuego$', 'f'), r('# ?% a la resistencia al hielo$', 'c'),
  r('# ?% a la resistencia al rayo$', 'l'), r('# ?% a la resistencia al caos$', 'x'),
  r('# ?% to fire and cold resistances?', 'f', 'c'), r('# ?% to fire and lightning resistances?', 'f', 'l'),
  r('# ?% to cold and lightning resistances?', 'c', 'l'),
  r('# ?% to fire resistance$', 'f'), r('# ?% to cold resistance$', 'c'),
  r('# ?% to lightning resistance$', 'l'), r('# ?% to chaos resistance$', 'x'),
  r('# a todos los atributos', 's', 'd', 'i'), r('# to all attributes', 's', 'd', 'i'),
  r('# a la fuerza y (?:a la )?destreza', 's', 'd'), r('# a la fuerza y (?:a la )?inteligencia', 's', 'i'),
  r('# a la destreza y (?:a la )?inteligencia', 'd', 'i'),
  r('# a la fuerza$', 's'), r('# a la destreza$', 'd'), r('# a la inteligencia$', 'i'),
  r('# to strength and dexterity', 's', 'd'), r('# to strength and intelligence', 's', 'i'), r('# to dexterity and intelligence', 'd', 'i'),
  r('# to strength$', 's'), r('# to dexterity$', 'd'), r('# to intelligence$', 'i'),
  r('# a la vida máxima$', 'hp'), r('# to maximum life$', 'hp'),
  r('# al maná máximo$', 'm'), r('# to maximum mana$', 'm'),
  r('# al escudo de energía máximo$', 'es'), r('# to maximum energy shield$', 'es'),
  r('# a la evasión$', 'ev'), r('# to evasion rating$', 'ev'),
  r('# a la armadura$', 'ar'), r('# to armour$', 'ar'),
  r('# al espíritu$', 'spr'), r('# de espíritu$', 'spr'), r('# to spirit$', 'spr'),
  r('# a la precisión$', 'acc'), r('# to accuracy rating$', 'acc'),
  par('agrega de # a # de daño físico a los ataques', 'lo', 'hi'), par('adds # to # physical damage to attacks', 'lo', 'hi'),
  r('el # ?% del daño físico (?:de (?:los )?ataques? )?se absorbe como vida', 'll'),
  r('# ?% of physical (?:attack )?damage leeched as life', 'll'), r('leech(?:es)? # ?% of physical (?:attack )?damage as life', 'll'),
  r('el # ?% del daño físico (?:de (?:los )?ataques? )?se absorbe como maná', 'ml'),
  r('# ?% of physical (?:attack )?damage leeched as mana', 'ml'), r('leech(?:es)? # ?% of physical (?:attack )?damage as mana', 'ml'),
  r('velocidad de ataque aumentada un # ?%$', 'as'), r('# ?% increased attack speed$', 'as'),
  r('velocidad de movimiento aumentada un # ?%$', 'ms'), r('# ?% increased movement speed$', 'ms'),
  r('velocidad de habilidades aumentada un # ?%$', 'ss'), r('# ?% increased skill speed$', 'ss'),
  r('velocidad de lanzamiento(?: de hechizos)? aumentada un # ?%$', 'cs'), r('# ?% increased cast speed$', 'cs'),
  r('rareza de los objetos encontrados aumentada un # ?%', 'rar'), r('# ?% increased rarity of items found', 'rar'),
  r('regeneras # de vida por segundo', 'reg'), r('regenerate # life per second', 'reg'), r('# life regeneration per second', 'reg'),
  r('velocidad de regeneración de maná aumentada un # ?%', 'mr'), r('# ?% increased mana regeneration rate$', 'mr'),
  r('probabilidad de impacto crítico aumentada un # ?%$', 'crit'), r('# ?% increased critical hit chance$', 'crit'),
  r('bonificación de daño crítico aumentada un # ?%$', 'cdb'), r('# ?% increased critical damage bonus$', 'cdb'),
  r('# ?% a la bonificación de daño crítico$', 'cdb'), r('# ?% to critical damage bonus$', 'cdb'),
  r('daño aumentado un # ?%$', 'dmg'), r('# ?% increased damage$', 'dmg'),
  r('(?:ganas|otorga) # de vida por cada enemigo impactado', 'loh'), r('(?:gain|grants) # life per enemy hit', 'loh'),
  r('(?:ganas|otorga) # de vida por cada enemigo asesinado', 'lok'), r('(?:gain|grants) # life per enemy killed', 'lok'),
  r('# al nivel de todas las habilidades (?:de )?cuerpo a cuerpo', 'lvm'), r('# to level of all melee skills', 'lvm'),
  r('# al nivel de todas las habilidades de proyectil(?:es)?', 'lvp'), r('# to level of all projectile skills', 'lvp'),
  r('# al nivel de todas las habilidades de ataque', 'lva'), r('# to level of all attack skills', 'lva'),
  r('# ?% increased magnitude of damaging ailments you inflict', 'ail'),
  r('gain deflection rating equal to # ?% of evasion rating', 'defl'),
  r('you can apply # maximum impales on targets', 'imp'),
  r('ambushing hits with this weapon inflict corrupted blood on hit equal to # ?% of damage dealt', 'cbl'),
  r('ambushing hits inflict corrupted blood equal to # ?% of damage', 'cbl'),
  r('los impactos emboscadores de esta arma aplican sangre corrupta al impactar equivalente al # ?% del daño infligido', 'cbl'),
  [/^(cannot be frozen|no puedes ser congelado|inmune a la congelación)$/i, () => [['nofrz', 1]]],
];

export const aNumero = (s: string): number => Number(s.replace(',', '.'));

export function limpiar(t: unknown): string {
  return String(t ?? '').replace(/\r\n?/g, '\n').replace(/[\u00a0\u2007\u202f]/g, ' ')
    .replace(/[\u2012-\u2014\u2212]/g, '-').replace(/`{3}[a-z]*\n?/gi, '')
    .replace(/^\s*[>*]\s?/gm, '').replace(/[ \t]+/g, ' ');
}

const ETIQUETA = /\((implicit|implícito|rune|runa|enchant|encantamiento|crafted|fracturado|fractured|desecrated|profanado)\)\s*$/i;

export function leerModificador(linea: string, ambito: Ambito = 'global', tipo: TipoMod = 'explícito', grado: number | null = null): Modificador {
  let texto = linea.trim();
  const et = texto.match(ETIQUETA);
  if (et) {
    texto = texto.slice(0, et.index).trim();
    tipo = /impl/i.test(et[1]!) ? 'implícito' : /run/i.test(et[1]!) ? 'runa' : tipo === 'explícito' ? 'otro' : tipo;
  }
  const mod: Modificador = { texto, stats: {}, locales: {}, conocido: false, tipo, grado };
  const probar = (reglas: Regla[], destino: Valores): boolean => {
    for (const [re, fn] of reglas) {
      const m = texto.match(re);
      if (!m) continue;
      const v = m.slice(1).filter((x): x is string => x !== undefined).map(aNumero);
      for (const [k, n] of fn(v[0] ?? 0, v[1] ?? 0)) destino[k] = (destino[k] ?? 0) + n;
      return true;
    }
    return false;
  };
  mod.conocido = (ambito === 'arma' && probar(LOCALES_ARMA, mod.locales))
    || (ambito === 'armadura' && probar(LOCALES_ARMADURA, mod.locales))
    || probar(GLOBALES, mod.stats);
  return mod;
}

export const redondear = (v: number, d = 1): number => Math.round(v * 10 ** d) / 10 ** d;
export function sumar(destino: Valores, origen: Valores): Valores {
  for (const [k, n] of Object.entries(origen)) if (esClave(k) && n) destino[k] = redondear((destino[k] ?? 0) + n, 2);
  return destino;
}

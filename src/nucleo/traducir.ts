// Traducción orientativa de los textos del árbol, que GGG publica solo en inglés.
const TERMINOS: [RegExp, string][] = ([
  ['attack damage while on full life', 'daño de ataque con la vida llena'], ['attack damage while on low life', 'daño de ataque con poca vida'],
  ['attack area damage', 'daño de ataque en área'], ['area damage', 'daño en área'], ['melee damage', 'daño cuerpo a cuerpo'], ['damage against high alert enemies', 'daño contra enemigos en alerta máxima'],
  ['critical damage bonus with ambushing skills', 'daño crítico con habilidades emboscadoras'], ['critical damage bonus against unique enemies', 'daño crítico contra enemigos únicos'],
  ['attack damage', 'daño de ataque'], ['attack speed if you\'ve been hit recently', 'velocidad de ataque si te han golpeado hace poco'], ['attack speed', 'velocidad de ataque'],
  ['evasion rating if you have hit an enemy recently', 'evasión si has golpeado hace poco'], ['evasion rating while you have energy shield', 'evasión mientras tengas escudo'],
  ['evasion rating', 'evasión'], ['maximum energy shield', 'escudo de energía máximo'], ['energy shield', 'escudo de energía'], ['armour', 'armadura'],
  ['magnitude of poison you inflict', 'magnitud del veneno que aplicas'], ['poison duration', 'duración del veneno'], ['impale magnitude', 'magnitud de empalamiento'],
  ['physical damage', 'daño físico'], ['chaos damage', 'daño de caos'], ['projectile damage', 'daño de proyectil'], ['damage with daggers', 'daño con dagas'],
  ['damage with ambushing skills', 'daño con habilidades emboscadoras'], ['damage with hits against rare and unique enemies', 'daño de impacto contra raros y únicos'], ['damage', 'daño'],
  ['critical hit chance', 'probabilidad de crítico'], ['critical damage bonus with daggers', 'daño crítico con dagas'],
  ['critical damage bonus against enemies that have exited your presence recently', 'daño crítico contra enemigos que salieron de tu presencia hace poco'],
  ['critical damage bonus', 'daño crítico'], ['chance to shock', 'probabilidad de electrizar'], ['freeze buildup', 'acumulación de congelación'], ['stun buildup', 'acumulación de aturdimiento'],
  ['pin buildup', 'acumulación de inmovilización'], ['skill speed', 'velocidad de habilidades'], ['mana regeneration rate while in stealth', 'regeneración de maná en sigilo'],
  ['mana regeneration rate', 'regeneración de maná'], ['amount of mana leeched', 'maná absorbido'], ['cooldown recovery rate', 'recuperación de enfriamientos'],
  ['mana cost efficiency', 'eficiencia del coste de maná'], ['cost efficiency', 'eficiencia de costes'], ['skill effect duration', 'duración de efectos'], ['movement speed while in stealth', 'velocidad de movimiento en sigilo'],
  ['movement speed', 'velocidad de movimiento'], ['accuracy rating', 'precisión'], ['knockback distance', 'distancia de empuje'], ['blind effect', 'efecto de ceguera'],
  ['stun threshold while on full life', 'umbral de aturdimiento con la vida llena'], ['effect of fully broken armour', 'efecto de la armadura rota'],
  ['reservation efficiency of non-minion skills', 'eficiencia de reserva de habilidades sin esbirros'], ['projectile speed while wielding a dagger', 'velocidad de proyectil con daga'],
  ['maximum runic ward', 'protección rúnica máxima'], ['magnitude of daze', 'magnitud de aturdido'],
] as [string, string][]).map(([en, es]) => [new RegExp(`^${en}$`, 'i'), es]);
const termino = (en: string) => TERMINOS.find(([re]) => re.test(en))?.[1];
const FRASES: [RegExp, string][] = [
  [/^([\d.]+)% more Damage against Rare and Unique enemies$/i, 'Un $1 % más de daño contra raros y únicos'],
  [/^\+([\d.]+) to any Attribute$/i, '+$1 al atributo que elijas'], [/^\+([\d.]+) to Strength$/i, '+$1 de fuerza'],
  [/^\+([\d.]+) to Dexterity and Intelligence$/i, '+$1 de destreza e inteligencia'], [/^\+([\d.]+) to Dexterity$/i, '+$1 de destreza'], [/^\+([\d.]+) to Intelligence$/i, '+$1 de inteligencia'],
  [/^\+([\d.]+)% to Chaos Resistance$/i, '+$1 % de resistencia al caos'], [/^\+([\d.]+)% to Cold Resistance$/i, '+$1 % de resistencia al hielo'],
  [/^\+([\d.]+)% to Lightning Resistance$/i, '+$1 % de resistencia al rayo'], [/^\+([\d.]+)% to Fire Resistance$/i, '+$1 % de resistencia al fuego'],
  [/^([\d.]+)% faster start of Energy Shield Recharge$/i, 'El escudo empieza a recargarse un $1 % antes'],
  [/^Gain Deflection Rating equal to ([\d.]+)% of Evasion Rating$/i, 'Ganas desvío igual al $1 % de tu evasión'],
  [/^([\d.]+)% Surpassing chance to extract an additional Impale$/i, '$1 % de probabilidad de extraer un empalamiento más'],
  [/^Poisons you inflict deal Damage ([\d.]+)% faster$/i, 'Tus venenos hacen su daño un $1 % más rápido'],
  [/^Targets can be affected by \+([\d.]+) of your Poisons at the same time$/i, 'Un enemigo puede tener $1 veneno(s) tuyos más a la vez'],
  [/^Break ([\d.]+)% increased Armour$/i, 'Rompes un $1 % más de armadura'],
  [/^Projectiles have ([\d.]+)% chance for an additional Projectile when Forking$/i, '$1 % de probabilidad de un proyectil más al bifurcarse'],
  [/^Gain ([\d.]+)% of Damage as Extra (\w+) Damage$/i, 'Ganas un $1 % de tu daño como daño extra de $2'],
  [/^Immune to Poison$/i, 'Inmune al veneno'], [/^You can apply \+([\d.]+) Maximum Impales on targets$/i, '+$1 empalamientos máximos por enemigo'],
  [/^Recover ([\d.]+)% of maximum Mana on Kill$/i, 'Recuperas un $1 % del maná al matar'],
  [/^Recover ([\d.]+)% of maximum Life on Killing a Poisoned Enemy$/i, 'Recuperas un $1 % de la vida al matar a un envenenado'],
  [/^Collect all Remnants in your Presence when Stealth breaks$/i, 'Recoges los remanentes cercanos al salir del sigilo'],
];
const TIPO_DAÑO: Record<string, string> = { Lightning: 'rayo', Cold: 'hielo', Fire: 'fuego', Chaos: 'caos', Physical: 'físico' };
/** Devuelve null si no la sabe traducir: entonces se enseña el texto original. */
export function traducir(s: string): string | null {
  const m = s.match(/^([\d.]+)% (increased|reduced) (.+)$/i);
  const t = m && termino(m[3]!);
  if (t) return `${m[2]!.toLowerCase() === 'increased' ? '+' : '−'}${m[1]} % de ${t}`;
  for (const [re, es] of FRASES) if (re.test(s)) return s.replace(re, es).replace(/(Lightning|Cold|Fire|Chaos|Physical)$/, x => TIPO_DAÑO[x]!);
  return null;
}

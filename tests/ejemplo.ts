// Personaje y build inventados. Los datos reales de un jugador nunca van al repositorio.
import type { Personaje } from '../src/nucleo/personaje.ts';
import { personajeVacio } from '../src/nucleo/personaje.ts';
import { leerObjeto } from '../src/nucleo/objetos.ts';
import type { DatosArbol } from '../src/nucleo/arbol.ts';

const obj = (clase: string, rareza: string, nombre: string, base: string, ...secciones: string[]) =>
  `Clase de objeto: ${clase}\nRareza: ${rareza}\n${nombre}${base ? '\n' + base : ''}\n--------\n${secciones.join('\n--------\n')}`;
export const TEXTOS: Record<string, string> = {
  izq: obj('Dagas', 'Raro', 'Colmillo de prueba', 'Obsidian Dagger', 'Daño físico: 40-80\nProbabilidad de impacto crítico: 15.00%\nAtaques por segundo: 1.50', 'Requiere: Nivel 33, 30 Des, 20 Int',
    'Daño físico aumentado un 20% (runa)', 'Daño físico aumentado un 80%\nAgrega de 5 a 10 de daño físico\n+50 a la precisión'),
  der: obj('Dagas', 'Raro', 'Aguja de prueba', 'Obsidian Dagger', 'Daño físico: 20-40\nDaño de fuego: 5-15\nProbabilidad de impacto crítico: 15.00%\nAtaques por segundo: 1.50', 'Requiere: Nivel 33, 44 Des, 20 Int',
    'Agrega de 2 a 4 de daño físico\nAgrega de 5 a 15 de daño de fuego'),
  casco: obj('Cascos', 'Raro', 'Yelmo de prueba', 'Tribal Mask', 'Evasión: 90\nEscudo de energía: 30', 'Requiere: Nivel 30, 25 Des', '+20 a la vida máxima\n+5 a la destreza'),
  guantes: obj('Guantes', 'Único', 'Manos de prueba', 'Firm Bracers', 'Evasión: 40', 'Requiere: Nivel 11', '+20% a la resistencia al hielo\nUn efecto raro que la app no conoce'),
  anilloA: obj('Anillos', 'Único', 'Aro de prueba', 'Lazuli Ring', '+20 al maná máximo (implícito)', '+40 al maná máximo\nBeber un frasco hace algo especial'),
  anilloB: obj('Anillos', 'Mágico', 'Anillo de rayo', '', '+20% a la resistencia al rayo (implícito)', 'Agrega de 1 a 3 de daño físico a los ataques'),
  amuleto: obj('Amuletos', 'Único', 'Medalla de prueba', 'Lunar Amulet', '-10% a todas las resistencias elementales\nDaño aumentado un 20%'),
  mejorAnillo: obj('Anillos', 'Mágico', 'Anillo de topacio', '', 'Nivel de objeto: 41', '+30(20-30)% a la resistencia al rayo (implícito)', '+70(60-79) a la vida máxima'),
  otroAnillo: obj('Anillos', 'Raro', 'Lazo de prueba', 'Amethyst Ring', '+10% a la resistencia al caos (implícito)', '+6% a todas las resistencias elementales\nEl 7.69% del daño físico de ataque se absorbe como vida'),
  otroAmuleto: obj('Amuletos', 'Raro', 'Colgante de prueba', 'Azure Amulet', '+30 al maná máximo\n+8 a la destreza\n+3 a la fuerza'),
};
export function ejemplo(): Personaje {
  const p = personajeVacio();
  Object.assign(p, { nombre: 'Ejemplo', nivel: 45, acto: 4, puntosLibres: 2 });
  for (const [id, t] of Object.entries(TEXTOS)) p.objetos[id] = leerObjeto(t, id);
  p.panel = { hp: 700, es: 150, m: 400, spr: 60, s: 30, d: 45, i: 40, f: -2, c: 5, l: -8, x: 0 };
  p.equipo = { w1: 'izq', w2: 'der', w3: 'izq', w4: 'der', helm: 'casco', gloves: 'guantes', ring1: 'anilloA', ring2: 'anilloB', amulet: 'amuleto' };
  p.equipoPanel = { ...p.equipo };
  p.original = { panel: { ...p.panel }, equipo: { ...p.equipo } };
  p.habilidades = [{ nombre: 'Viper Strike', nivel: 9, soportes: ['Brutality II'] }, { nombre: 'Grim Bargain', nivel: 11, soportes: [] }, { nombre: 'Otra Cosa', nivel: 3, soportes: [] }];
  return p;
}
const pieza = (inventory_id: string, additional_text: string, extra = {}) => ({ inventory_id, additional_text, slot_x: 0, slot_y: 0, level_interval: [30, 100], ...extra });
export const BUILD = JSON.stringify({
  name: '🔰Lvl 41-Maps - Build de prueba', author: 'Nadie', link: 'https://example.com/guia', ascendancy: 'Shadow2',
  inventory_slots: [
    pieza('Weapon1', 'Obsidian Dagger\n1. 110% increased Physical Damage\n2. Adds 13 to 23 Physical Damage'), pieza('Offhand1', 'Obsidian Dagger\n1. 110% increased Physical Damage\n2. Adds 13 to 23 Physical Damage'),
    pieza('Gloves1', 'Moulded Mitts\n1. +140 to maximum Life\n2. 8% increased Attack Speed\n\nUna nota del autor'), pieza('Ring1', 'Amethyst Ring\n1. +140 to maximum Life'), pieza('Ring2', 'Topaz Ring\n1. Adds 6 to 12 Physical Damage to Attacks'),
    pieza('Amulet1', 'Solar Amulet\n1. +43 to Spirit\n2. Algo que no existe'), pieza('Cosa9', 'X'), pieza('Boots1', 'Stone Greaves\n1. +140 to maximum Life', { level_interval: [80, 100] }),
  ],
  skills: [
    { id: 'Metadata/Items/Gems/SkillGemViperStrike', support_skills: [{ id: 'Metadata/Items/Gems/SupportGemBrutalityTwo' }, { id: 'Metadata/Items/Gems/SupportGemUulNetolsEmbrace' }] },
    { id: 'Metadata/Items/Gem/SkillGemHeraldOfBlood', level_interval: [10, 100] }, { id: 'Metadata/Items/Gems/SkillGemBladeVortex', level_interval: [41, 100] }, { id: 'Metadata/Items/Gems/SkillGemEclipse', level_interval: [52, 100] },
  ],
  passives: [{ id: 'a1' }, { id: 'a2' }, { id: 'gran' }, { id: 'a1' }, { id: 'b1' }, { id: 'lejos' }, { id: 'set1', weapon_set: 1 }, { id: 'no-existe' }, { id: 'asc1' }],
});
// inicio — a1 — a2 — gran        b1 cuelga de a1; lejos cuelga de un puente que no está en la guía
const n = (t: string, a?: string) => ({ n: t, s: [], x: 0, y: 0, t: t as never, ...(a ? { a } : {}) });
export const ARBOL: DatosArbol = {
  version: 'prueba', commit: '', nodos: { ini: n('inicio'), a1: n('menor'), a2: n('atributo'), gran: n('notable'), b1: n('menor'), puente: n('atributo'), lejos: n('menor'), set1: n('menor'), extra: n('menor'), ascIni: n('inicio', 'Shadow2'), asc1: n('menor', 'Shadow2') },
  aristas: [['ini', 'a1'], ['a1', 'a2'], ['a2', 'gran'], ['a1', 'b1'], ['b1', 'puente'], ['puente', 'lejos'], ['gran', 'set1'], ['ini', 'extra'], ['ascIni', 'asc1']],
  clases: { Shadow: { inicio: 'ini', cambios: { a1: { n: 'Cambiado', s: ['x'] } }, ascendencias: { Shadow2: 'Infiltrator' } } },
};
/** Un filtro mínimo con la misma estructura que el de NeverSink. */
const CLASES = '"Amulets" "Belts" "Body Armours" "Boots" "Bows" "Bucklers" "Crest Shields" "Crossbows" "Daggers" "Foci" "Gloves" "Helmets" "One Hand Maces" "One Hand Swords" "Quarterstaves" "Quivers" "Rings" "Sceptres" "Spears" "Staves" "Talismans" "Targes" "Tower Shields" "Traps" "Two Hand Maces" "Two Hand Swords" "Wands"';
const RAYA = '#'.padEnd(112, '=');
export const NEVERSINK = `#Online Item Filter
#name:NeverSink-prueba
#realm:poe2
#lastUpdate:2027-01-01T13:23:58Z
${RAYA}
# NeverSink's Indepth Loot Filter - for Path of Exile 2
${RAYA}
# VERSION:  1.0.3b
# TYPE:     2-SEMI-STRICT
# AUTHOR:   NeverSink

Show # $type->uniques $tier->unicos
	Rarity Unique
	SetFontSize 45

Show # $type->leveling->salvagable $tier->calidad
	Quality >= 1
	Rarity Normal Magic
	Class == ${CLASES}

${RAYA}
# [[3600]] Leveling - Rules
${RAYA}

Show # $type->leveling->rare $tier->raros
	Rarity Rare
	Class == ${CLASES}

Show # $type->leveling->normal $tier->normal
	Rarity Normal Magic
	Class == ${CLASES}

Show # $type->anyremaining $tier->resto
	SetFontSize 45
`;

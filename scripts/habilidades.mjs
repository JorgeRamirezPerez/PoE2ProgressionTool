// Genera src/datos/habilidades.json: cuánto daño de arma usa cada ataque de daga, su velocidad y qué hace con dos armas.
// Uso: npm run habilidades. Fuente fijada por commit y comprobada con SHA-256; el resultado no se sube (ver docs/datos.md).
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const COMMIT = 'fcd1c1804309f949c2f6d117757f3b172666729e', SHA = 'b568d4618aea2200fd6842dce6b2574f983af1931f0e93556e87de89c9a20529';
const ARCHIVOS = ['act_int', 'act_dex', 'act_str', 'other'];
const textos = await Promise.all(ARCHIVOS.map(async f => {
  const r = await fetch(`https://raw.githubusercontent.com/PathOfBuildingCommunity/PathOfBuilding-PoE2/${COMMIT}/src/Data/Skills/${f}.lua`, { signal: AbortSignal.timeout(180_000) });
  if (!r.ok) throw new Error(`No se pudo descargar ${f}.lua: ${r.status}`);
  return r.text();
}));
const suma = textos.reduce((h, t) => h.update(t), createHash('sha256')).digest('hex');
if (suma !== SHA) throw new Error(`Los datos de habilidades no son los esperados.\n  esperado ${SHA}\n  recibido ${suma}`);
const num = (s, re) => { const m = s.match(re); return m ? Number(m[1]) : undefined; };
const habilidades = {};
for (const lua of textos) {
  for (const bloque of lua.split(/^skills\["/m).slice(1)) {
    const id = bloque.slice(0, bloque.indexOf('"'));
    const armas = bloque.match(/\n\tweaponTypes = \{([\s\S]*?)\n\t\}/)?.[1] ?? '';
    const tipos = bloque.match(/\n\tskillTypes = \{(.*)/)?.[1] ?? '';
    if (!id.endsWith('Player') || !/"Dagger"/.test(armas) || !/SkillType\.Attack\]/.test(tipos) || /SkillType\.Triggered\]/.test(tipos)) continue;
    const nombre = bloque.match(/\n\tname = "(.+?)"/)?.[1];
    const tabla = bloque.match(/\n\tlevels = \{([\s\S]*?)\n\t\}/)?.[1] ?? '';
    const niveles = [...tabla.matchAll(/\[(\d+)\] = \{(.*)\}/g)].map(m => num(m[2], /baseMultiplier = ([\d.]+)/) ?? 1);
    if (!nombre || niveles.length < 20 || new Set(niveles).size === 1) continue; // sin multiplicador propio: auras y similares
    // Solo el primer modo de la habilidad: es el que enseña la lista de habilidades del juego.
    const modo = bloque.match(/\n\tstatSets = \{([\s\S]*)/)?.[1].split(/\n\t\t\[2\] = \{/)[0] ?? '';
    const c = clave => num(modo, new RegExp(`\\{ "${clave.replace(/[+%]/g, '\\$&')}", (-?[\\d.]+) \\}`)) ?? 0;
    const doble = /SkillType\.DualWieldOnly\]/.test(tipos);
    const ficha = {
      nombre, niveles, velocidad: num(tabla, /attackSpeedMultiplier = (-?[\d.]+)/) ?? 0,
      area: /\barea = true/.test(modo), melee: /\bmelee = true/.test(modo), proyectil: /\bprojectile = true/.test(modo),
      dosArmas: { dano: c('active_skill_damage_+%_final_while_dual_wielding'), velocidad: c('active_skill_attack_speed_+%_final_while_dual_wielding'), emboscada: c('active_skill_damage_+%_final_while_dual_wielding_when_ambushing') },
      porUso: /base_skill_show_average_damage_instead_of_dps/.test(modo),
    };
    if (nombre === 'Dagger Stab' && !doble) { habilidades['Dagger Stab (una daga)'] = ficha; continue; }
    habilidades[nombre] ??= ficha;
  }
}
const salida = { fuente: 'Path of Building Community, PathOfBuilding-PoE2 (MIT)', commit: COMMIT, habilidades: Object.fromEntries(Object.entries(habilidades).sort(([a], [b]) => a.localeCompare(b))) };
writeFileSync(new URL('../src/datos/habilidades.json', import.meta.url), JSON.stringify(salida).replace(/("[^"]+":\{"nombre")/g, '\n$1') + '\n');
console.log(Object.keys(salida.habilidades).length, 'habilidades');

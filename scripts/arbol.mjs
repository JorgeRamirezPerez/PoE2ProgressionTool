// Descarga la exportación oficial del árbol en una versión fija y guarda solo lo que usa la app.
// Uso: npm run arbol            (descarga de GitHub)
//      npm run arbol -- ruta/a/data.json
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const COMMIT = '1a72b08b75823aae3110523a81f164a99511e7e7'; // «1.0.1», 24 dic 2026
const VERSION = '1.0.1';
const SHA256 = '568b170cc9eccdefd9a83aef051d8e047eafca1badd6016e0e77e22a839e4e9b';
const url = `https://raw.githubusercontent.com/grindinggear/poe2-skilltree-export/${COMMIT}/data.json`;

let bruto;
if (process.argv[2]) bruto = await readFile(process.argv[2]);
else {
  const r = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!r.ok) throw new Error(`No se pudo descargar el árbol: ${r.status} ${url}`);
  bruto = Buffer.from(await r.arrayBuffer());
}
const suma = createHash('sha256').update(bruto).digest('hex');
if (suma !== SHA256) throw new Error(`El árbol no es la versión ${VERSION} esperada.\n  esperado ${SHA256}\n  recibido ${suma}`);

const d = JSON.parse(bruto);
const limpio = s => s.replace(/\[(?:[^\]|]*\|)?([^\]]*)\]/g, '$1');
const r0 = n => Math.round(n);
const nodos = {}, aristas = [], idDe = {};
for (const [k, n] of Object.entries(d.nodes)) {
  if (!n.id || n.x === undefined || n.isMastery) continue;
  idDe[k] = n.id;
  const t = n.classStartIndex !== undefined || n.isAscendancyStart ? 'inicio' : n.isKeystone ? 'clave' : n.isNotable ? 'notable' : n.isJewelSocket ? 'joya' : n.isGenericAttribute ? 'atributo' : 'menor';
  nodos[n.id] = { n: limpio(n.name), s: (n.stats ?? []).flatMap(s => limpio(s).split('\n')), x: r0(n.x), y: r0(n.y), t, ...(n.ascendancyId ? { a: n.ascendancyId } : {}) };
}
const vistas = new Set();
for (const [k, n] of Object.entries(d.nodes)) {
  if (!idDe[k]) continue;
  for (const o of [...(n.out ?? []), ...(n.in ?? [])]) {
    const clave = Number(k) < Number(o) ? `${k}-${o}` : `${o}-${k}`;
    if (!idDe[o] || vistas.has(clave)) continue;
    vistas.add(clave);
    // El paso de la clase a la ascendencia no es un camino normal.
    if (nodos[idDe[k]].a !== nodos[idDe[o]].a) continue;
    const arco = n.connections?.find(c => c.to === o) ?? d.nodes[o].connections?.find(c => c.to === k);
    aristas.push(arco?.orbitX !== undefined ? [idDe[k], idDe[o], r0(arco.orbitX), r0(arco.orbitY)] : [idDe[k], idDe[o]]);
  }
}
const inicios = Object.entries(d.nodes).filter(([, n]) => n.classStartIndex !== undefined);
const clases = Object.fromEntries(d.classes.map((c, i) => {
  const inicio = inicios.find(([, n]) => n.classStartIndex.includes(i));
  const cambios = {};
  for (const [a, b] of Object.entries(c.overridePairs ?? {})) {
    const o = d.skillOverrides[b];
    if (idDe[a] && o) cambios[idDe[a]] = { n: limpio(o.name), s: (o.stats ?? []).flatMap(s => limpio(s).split('\n')) };
  }
  return [c.name, { inicio: inicio ? idDe[inicio[0]] : '', cambios, ascendencias: Object.fromEntries(c.ascendancies.map(a => [a.id, a.name])) }];
}));
await writeFile(new URL('../src/datos/arbol.json', import.meta.url), JSON.stringify({ version: VERSION, commit: COMMIT, nodos, aristas, clases }));
console.log(`Árbol ${VERSION}: ${Object.keys(nodos).length} nodos, ${aristas.length} conexiones, ${Object.keys(clases).length} clases.`);

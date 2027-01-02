import { contextBridge, ipcRenderer } from 'electron';
import type { Paneles } from '../nucleo/estado.ts';
import type { DatosDelDia, EnJuego, Lectura, Puente } from './contrato.ts';
const puente: Puente = {
  arrancar: () => ipcRenderer.invoke('arrancar'),
  guardar: estado => ipcRenderer.invoke('guardar', JSON.stringify(estado)),
  abrirArchivos: () => ipcRenderer.invoke('abrir'),
  exportar: (nombre, texto) => ipcRenderer.invoke('exportar', nombre, texto),
  leerPortapapeles: () => ipcRenderer.invoke('portapapeles'),
  elegirRegistro: () => ipcRenderer.invoke('elegir-registro'),
  alCambiarJuego: f => { ipcRenderer.on('juego', (_e, j: EnJuego) => f(j)); },
  imagen: arte => ipcRenderer.invoke('imagen', arte),
  verFiltro: () => ipcRenderer.invoke('ver-filtro'),
  hacerFiltro: () => ipcRenderer.invoke('hacer-filtro'),
  abrirEnlace: url => ipcRenderer.send('enlace', url),
  panel: (cual, v) => ipcRenderer.send('ver-panel', cual, v),
  recolocarPaneles: () => ipcRenderer.send('recolocar'),
  reiniciar: () => ipcRenderer.send('reiniciar'),
  alCambiarVersion: f => { ipcRenderer.on('version', () => f()); },
  alCambiarDatos: f => { ipcRenderer.on('datos', (_e, d: DatosDelDia) => f(d)); },
  alLeerObjeto: f => { ipcRenderer.on('objeto', (_e, t: string, con: Lectura) => f(t, con)); },
  alCambiarPanel: f => { ipcRenderer.on('panel', (_e, p: Paneles) => f(p)); },
};
contextBridge.exposeInMainWorld('poeta', puente);

import { contextBridge, ipcRenderer } from 'electron';
import type { DatosDelDia, Puente } from './contrato.ts';
const puente: Puente = {
  arrancar: () => ipcRenderer.invoke('arrancar'),
  guardar: estado => ipcRenderer.invoke('guardar', JSON.stringify(estado)),
  abrirArchivos: () => ipcRenderer.invoke('abrir'),
  exportar: (nombre, texto) => ipcRenderer.invoke('exportar', nombre, texto),
  leerPortapapeles: () => ipcRenderer.invoke('portapapeles'),
  imagen: arte => ipcRenderer.invoke('imagen', arte),
  verFiltro: () => ipcRenderer.invoke('ver-filtro'),
  hacerFiltro: () => ipcRenderer.invoke('hacer-filtro'),
  abrirEnlace: url => ipcRenderer.send('enlace', url),
  panel: v => ipcRenderer.send('ver-panel', v),
  alCambiarDatos: f => { ipcRenderer.on('datos', (_e, d: DatosDelDia) => f(d)); },
  alLeerObjeto: f => { ipcRenderer.on('objeto', (_e, t: string) => f(t)); },
  alCambiarPanel: f => { ipcRenderer.on('panel', (_e, v: boolean, p: { x: number; y: number } | null) => f(v, p)); },
};
contextBridge.exposeInMainWorld('vigia', puente);

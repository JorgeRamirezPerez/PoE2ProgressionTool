import { contextBridge, ipcRenderer } from 'electron';
import type { Puente } from './contrato.ts';
const puente: Puente = {
  arrancar: () => ipcRenderer.invoke('arrancar'),
  guardar: estado => ipcRenderer.invoke('guardar', JSON.stringify(estado)),
  abrirArchivos: () => ipcRenderer.invoke('abrir'),
  exportar: (nombre, texto) => ipcRenderer.invoke('exportar', nombre, texto),
  leerPortapapeles: () => ipcRenderer.invoke('portapapeles'),
  abrirEnlace: url => ipcRenderer.send('enlace', url),
  panel: v => ipcRenderer.send('ver-panel', v),
  alLeerObjeto: f => { ipcRenderer.on('objeto', (_e, t: string) => f(t)); },
  alCambiarPanel: f => { ipcRenderer.on('panel', (_e, v: boolean, p: { x: number; y: number } | null) => f(v, p)); },
};
contextBridge.exposeInMainWorld('vigia', puente);

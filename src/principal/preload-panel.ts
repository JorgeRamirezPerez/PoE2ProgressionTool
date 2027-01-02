import { contextBridge, ipcRenderer } from 'electron';
import type { PuentePanel, VistaPanel } from './contrato.ts';
const puente: PuentePanel = { alPintar: f => { ipcRenderer.on('pintar', (_e, v: VistaPanel) => f(v)); }, listo: () => ipcRenderer.send('panel-listo'), alto: px => ipcRenderer.send('panel-alto', px), arrastrar: f => ipcRenderer.send('panel-arrastrar', f), dejar: () => ipcRenderer.send('panel-dejar') };
contextBridge.exposeInMainWorld('vigiaPanel', puente);

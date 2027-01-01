import { contextBridge, ipcRenderer } from 'electron';
import type { PuentePanel, VistaPanel } from './contrato.ts';
const puente: PuentePanel = { alPintar: f => { ipcRenderer.on('pintar', (_e, v: VistaPanel) => f(v)); }, listo: () => ipcRenderer.send('panel-listo') };
contextBridge.exposeInMainWorld('vigiaPanel', puente);

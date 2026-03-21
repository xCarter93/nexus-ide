import { contextBridge, ipcRenderer } from 'electron';
import type { IpcInvokeChannels, IpcEventChannels } from '@nexus-ide/shared';

const api = {
  invoke: <K extends keyof IpcInvokeChannels>(
    channel: K,
    ...args: IpcInvokeChannels[K]['args']
  ): Promise<IpcInvokeChannels[K]['return']> => {
    return ipcRenderer.invoke(channel, ...args);
  },

  on: <K extends keyof IpcEventChannels>(
    channel: K,
    callback: (data: IpcEventChannels[K]) => void
  ): (() => void) => {
    const handler = (_event: Electron.IpcRendererEvent, data: IpcEventChannels[K]) => callback(data);
    ipcRenderer.on(channel, handler);
    return () => {
      ipcRenderer.removeListener(channel, handler);
    };
  },
};

contextBridge.exposeInMainWorld('nexus', api);

export type NexusAPI = typeof api;

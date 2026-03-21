import { contextBridge } from 'electron';

const api = {
  version: process.versions.electron,
};

contextBridge.exposeInMainWorld('nexus', api);

export type NexusAPI = typeof api;

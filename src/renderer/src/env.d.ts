/// <reference types="vite/client" />

declare global {
  interface Window {
    nexus: import('../../preload/index').NexusAPI;
  }
}

export {};

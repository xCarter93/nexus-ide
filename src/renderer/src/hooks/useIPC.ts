import { useEffect, useCallback } from 'react';
import type { IpcInvokeChannels, IpcEventChannels } from '@nexus-ide/shared';

/**
 * Subscribe to an IPC event channel. Automatically cleans up on unmount.
 */
export function useIPCEvent<K extends keyof IpcEventChannels>(
  channel: K,
  callback: (data: IpcEventChannels[K]) => void
): void {
  const stableCallback = useCallback(callback, [callback]);

  useEffect(() => {
    const unsubscribe = window.nexus.on(channel, stableCallback);
    return unsubscribe;
  }, [channel, stableCallback]);
}

/**
 * Invoke an IPC channel with typed args and return value.
 */
export async function ipcInvoke<K extends keyof IpcInvokeChannels>(
  channel: K,
  ...args: IpcInvokeChannels[K]['args']
): Promise<IpcInvokeChannels[K]['return']> {
  return window.nexus.invoke(channel, ...args);
}

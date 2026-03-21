import type { IpcInvokeChannels, IpcEventChannels } from './ipc-channels';

// Extract channel names as string union types
export type InvokeChannel = keyof IpcInvokeChannels;
export type EventChannel = keyof IpcEventChannels;

// Extract args and return types for a specific invoke channel
export type InvokeArgs<K extends InvokeChannel> = IpcInvokeChannels[K]['args'];
export type InvokeReturn<K extends InvokeChannel> = IpcInvokeChannels[K]['return'];

// Extract event data type for a specific event channel
export type EventData<K extends EventChannel> = IpcEventChannels[K];

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { FileTree } from './FileTree';

// Polyfill ResizeObserver for test environment
globalThis.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock window.nexus
const mockInvoke = vi.fn();
const mockOn = vi.fn(() => vi.fn()); // returns unsubscribe

vi.stubGlobal('window', {
  ...window,
  nexus: {
    invoke: mockInvoke,
    on: mockOn,
  },
});

// Mock the stores
vi.mock('@renderer/stores', () => ({
  useAppStore: vi.fn((selector) => {
    const state = {
      treeData: {
        'test-project': [
          { id: '/test/folder-a', name: 'folder-a', isDirectory: true, children: null },
          { id: '/test/file-b.ts', name: 'file-b.ts', isDirectory: false },
        ],
      },
      setTreeData: vi.fn(),
      updateTreeChildren: vi.fn(),
      addExpandedFolder: vi.fn(),
      removeExpandedFolder: vi.fn(),
      showHiddenFiles: { 'test-project': true },
      collapseAllFolders: vi.fn(),
    };
    return selector(state);
  }),
}));

describe('FileTree', () => {
  beforeEach(() => {
    mockInvoke.mockReset();
    mockInvoke.mockResolvedValue([]);
  });

  it('renders without crashing', () => {
    render(<FileTree projectId="test-project" rootPath="/test" />);
    // Tree container should exist with nodrag nowheel classes
    const container = document.querySelector('.nodrag.nowheel');
    expect(container).toBeTruthy();
  });

  it('registers root and calls fs:readdir on mount', () => {
    render(<FileTree projectId="test-project" rootPath="/test" />);
    expect(mockInvoke).toHaveBeenCalledWith('fs:register-root', '/test');
    expect(mockInvoke).toHaveBeenCalledWith('fs:readdir', '/test');
  });

  it('calls fs:watch on mount', () => {
    render(<FileTree projectId="test-project" rootPath="/test" />);
    expect(mockInvoke).toHaveBeenCalledWith('fs:watch', 'test-project', '/test');
  });
});

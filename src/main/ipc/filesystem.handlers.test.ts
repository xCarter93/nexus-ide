import { describe, it, expect } from 'vitest';
import { FilesystemService } from '../services/filesystem.service';

describe('filesystem handler path validation', () => {
  const service = new FilesystemService();

  it('blocks access outside allowed project roots', () => {
    expect(service.validatePath('/etc/passwd', ['/Users/test/project'])).toBe(false);
  });

  it('allows access within project root', () => {
    expect(service.validatePath('/Users/test/project/src/file.ts', ['/Users/test/project'])).toBe(true);
  });

  it('blocks traversal via ../', () => {
    expect(service.validatePath('/Users/test/project/../../../etc/passwd', ['/Users/test/project'])).toBe(false);
  });
});

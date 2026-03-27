import { describe, it, expect } from 'vitest';

describe('AgentToolRegistry', () => {
  it.todo('returns correct metadata for read_file tool');
  it.todo('returns correct metadata for execute_command tool');
  it.todo('returns _default fallback for unknown tool names');
  it.todo('handles MCP tools with serverId__toolName format');
  it.todo('sets isExploring true for read_file, list_files, search_files, grep, glob');
  it.todo('sets isExploring false for write_file, edit_file, execute_command');
  it.todo('title function returns different text for done vs running status');
  it.todo('subtitle extracts filename from file_path arg');
});

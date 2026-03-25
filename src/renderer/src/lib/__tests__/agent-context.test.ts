import { describe, test } from 'vitest';

describe('Agent Context - Edge-based tool scoping', () => {
  describe('buildToolsFromConnectedNodes', () => {
    test.todo('project node connection adds list_files, read_file, write_file tools');
    test.todo('terminal node connection adds read_terminal, execute_command tools');
    test.todo('editor node connection adds file tools scoped to editor project');
    test.todo('multiple connections deduplicate tools by name');
    test.todo('no connections returns empty tool array');
  });

  describe('edge removal', () => {
    test.todo('removing project edge removes file tools');
    test.todo('removing terminal edge removes terminal tools');
    test.todo('removing last edge leaves empty tool set');
  });
});

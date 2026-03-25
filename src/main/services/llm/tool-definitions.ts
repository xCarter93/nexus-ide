import type { ToolDefinition } from '@nexus-ide/shared';
import { getMcpToolDefinitions } from '../mcp/mcp-tool-bridge';

export const LIST_FILES_TOOL: ToolDefinition = {
  name: 'list_files',
  description:
    'List files and directories at a given path within the project. Returns file names with type indicators.',
  inputSchema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Relative path within the project root. Use "." for root.',
      },
    },
    required: ['path'],
  },
};

export const READ_FILE_TOOL: ToolDefinition = {
  name: 'read_file',
  description: 'Read the contents of a file. Returns the full file content as text.',
  inputSchema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Relative path to the file within the project root.',
      },
    },
    required: ['path'],
  },
};

export const WRITE_FILE_TOOL: ToolDefinition = {
  name: 'write_file',
  description:
    'Write content to a file. Creates the file if it does not exist, or replaces existing content. The proposed changes will be shown to the user for review before being applied.',
  inputSchema: {
    type: 'object',
    properties: {
      path: {
        type: 'string',
        description: 'Relative path to the file within the project root.',
      },
      content: {
        type: 'string',
        description: 'The full file content to write.',
      },
    },
    required: ['path', 'content'],
  },
};

export const READ_TERMINAL_TOOL: ToolDefinition = {
  name: 'read_terminal',
  description: 'Read recent output from a connected terminal session.',
  inputSchema: {
    type: 'object',
    properties: {
      lines: {
        type: 'number',
        description: 'Number of recent lines to read. Default 50.',
      },
    },
  },
};

export const EXECUTE_COMMAND_TOOL: ToolDefinition = {
  name: 'execute_command',
  description:
    'Execute a shell command in a connected terminal session. Commands may require user approval.',
  inputSchema: {
    type: 'object',
    properties: {
      command: {
        type: 'string',
        description: 'The shell command to execute.',
      },
    },
    required: ['command'],
  },
};

const BUILT_IN_TOOLS: ToolDefinition[] = [
  LIST_FILES_TOOL,
  READ_FILE_TOOL,
  WRITE_FILE_TOOL,
  READ_TERMINAL_TOOL,
  EXECUTE_COMMAND_TOOL,
];

/**
 * Get all tool definitions: built-in tools + MCP tools from running servers.
 */
export function getAllToolDefinitions(): ToolDefinition[] {
  return [...BUILT_IN_TOOLS, ...getMcpToolDefinitions()];
}

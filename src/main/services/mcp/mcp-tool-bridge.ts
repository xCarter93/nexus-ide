import type { ToolDefinition } from '@nexus-ide/shared';
import type { ToolExecutionResult } from '../llm/tool-executor';
import { getAllTools, callServerTool } from './mcp-manager';

/**
 * Get MCP tool definitions formatted for the agent tool system.
 * Tool names use `{serverId}__{toolName}` format (double underscore separator).
 */
export function getMcpToolDefinitions(): ToolDefinition[] {
  const mcpTools = getAllTools();
  return mcpTools.map((tool) => ({
    name: `${tool.serverId}__${tool.name}`,
    description: `[${tool.serverName}] ${tool.description ?? tool.name}`,
    inputSchema: tool.inputSchema,
  }));
}

/**
 * Check if a tool name is an MCP tool (contains double underscore separator).
 */
export function isMcpTool(toolName: string): boolean {
  return toolName.includes('__');
}

/**
 * Execute an MCP tool call by parsing the serverId and toolName from the
 * combined name format `{serverId}__{toolName}`.
 */
export async function executeMcpTool(
  toolName: string,
  args: Record<string, unknown>,
): Promise<ToolExecutionResult> {
  const separatorIndex = toolName.indexOf('__');
  if (separatorIndex === -1) {
    return { result: `Error: Invalid MCP tool name format: ${toolName}` };
  }

  const serverId = toolName.slice(0, separatorIndex);
  const mcpToolName = toolName.slice(separatorIndex + 2);

  try {
    const content = await callServerTool(serverId, mcpToolName, args);

    // Normalize MCP response content to string
    let resultText: string;
    if (typeof content === 'string') {
      resultText = content;
    } else if (Array.isArray(content)) {
      // MCP returns content as array of { type, text } objects
      resultText = content
        .map((c: { type?: string; text?: string }) => c.text ?? JSON.stringify(c))
        .join('\n');
    } else {
      resultText = JSON.stringify(content);
    }

    return { result: resultText };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return { result: `MCP tool error (${serverId}/${mcpToolName}): ${error}` };
  }
}

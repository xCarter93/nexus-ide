import matter from 'gray-matter';
import { readdir, readFile } from 'fs/promises';
import { join, extname } from 'path';
import type { AgentDefinition } from '@nexus-ide/shared';

/**
 * Parse a single agent definition markdown file.
 * Uses gray-matter for YAML frontmatter parsing.
 *
 * Expected format:
 * ---
 * name: code-reviewer
 * description: Reviews code for quality
 * tools: Read, Glob, Grep
 * disallowedTools: Bash
 * model: sonnet
 * ---
 * You are a code reviewer. When invoked...
 */
export function parseAgentDefinition(
  content: string,
  filename: string,
  source: 'user' | 'project',
  filePath: string,
): AgentDefinition {
  const { data, content: body } = matter(content);

  // Parse tools (string CSV or array)
  let tools: string[] | undefined;
  if (typeof data.tools === 'string') {
    tools = data.tools
      .split(',')
      .map((t: string) => t.trim())
      .filter(Boolean);
  } else if (Array.isArray(data.tools)) {
    tools = data.tools.map(String);
  }

  // Parse disallowedTools (string CSV or array)
  let disallowedTools: string[] | undefined;
  if (typeof data.disallowedTools === 'string') {
    disallowedTools = data.disallowedTools
      .split(',')
      .map((t: string) => t.trim())
      .filter(Boolean);
  } else if (Array.isArray(data.disallowedTools)) {
    disallowedTools = data.disallowedTools.map(String);
  }

  // Parse model
  let model: string | undefined;
  if (typeof data.model === 'string' && data.model.trim()) {
    model = data.model.trim();
  }

  return {
    name: typeof data.name === 'string' ? data.name : filename.replace(/\.md$/i, ''),
    description: typeof data.description === 'string' ? data.description : '',
    prompt: body.trim(),
    tools,
    disallowedTools,
    model,
    source,
    filePath,
  };
}

/**
 * Scan a directory for .md agent definition files and parse them.
 */
async function scanDirectory(
  dir: string,
  source: 'user' | 'project',
): Promise<AgentDefinition[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    const definitions: AgentDefinition[] = [];

    for (const entry of entries) {
      if (!entry.isFile() || extname(entry.name).toLowerCase() !== '.md') continue;

      const filePath = join(dir, entry.name);
      try {
        const content = await readFile(filePath, 'utf-8');
        definitions.push(parseAgentDefinition(content, entry.name, source, filePath));
      } catch {
        // Skip files that fail to parse
        console.warn(`[agent-definitions] Failed to parse ${filePath}`);
      }
    }

    return definitions;
  } catch {
    // Directory doesn't exist -- return empty
    return [];
  }
}

/**
 * Load all agent definitions from project and user directories.
 * Project definitions take priority over user definitions with the same name.
 *
 * Scanned locations:
 * 1. {projectPath}/.nexus/agents/ (project-level, committed to git)
 * 2. ~/.nexus/agents/ is deferred to future phase (user-level)
 */
export async function loadAgentDefinitions(
  projectPath?: string,
): Promise<AgentDefinition[]> {
  const definitions: AgentDefinition[] = [];

  // Project-level definitions
  if (projectPath) {
    const projectDefs = await scanDirectory(join(projectPath, '.nexus', 'agents'), 'project');
    definitions.push(...projectDefs);
  }

  return definitions;
}

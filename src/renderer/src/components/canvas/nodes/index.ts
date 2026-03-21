import { ProjectCard } from './ProjectCard';
import { ProjectIsolate } from './ProjectIsolate';
import { EditorNode } from './EditorNode';
import { TerminalNode } from './TerminalNode';
import { AgentNode } from './AgentNode';
import { BrowserNode } from './BrowserNode';

// MUST be defined at module level, NOT inside a component
// Defining inside a component causes React Flow to unmount/remount all nodes every render
export const nodeTypes = {
  projectCard: ProjectCard,
  projectIsolate: ProjectIsolate,
  editor: EditorNode,
  terminal: TerminalNode,
  agent: AgentNode,
  browser: BrowserNode,
};

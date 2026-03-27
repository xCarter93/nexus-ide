import { SqliteStore } from '../services/sqlite-store';
import { CredentialStore } from '../services/safe-storage';
import { AgentSessionStore } from '../services/agent-session-store';
import { registerStorageHandlers } from './storage.handlers';
import { registerCredentialHandlers } from './credentials.handlers';
import { registerFilesystemHandlers, cleanupFilesystemHandlers } from './filesystem.handlers';
import { registerPtyHandlers, cleanupPtyHandlers } from './pty.handlers';
import { registerAgentHandlers, cleanupAgentHandlers } from './agent.handlers';
import { registerMcpHandlers, cleanupMcpHandlers } from './mcp.handlers';
import { registerGitHandlers, cleanupGitHandlers } from './git.handlers';
import { registerSearchHandlers, cleanupSearchHandlers } from './search.handlers';
import { registerShellHandlers, cleanupShellHandlers } from './shell.handlers';
import { registerAdapter } from '../services/llm/provider-adapter';
import { AnthropicAdapter } from '../services/llm/anthropic-adapter';
import { OpenAIAdapter } from '../services/llm/openai-adapter';
import { GeminiAdapter } from '../services/llm/gemini-adapter';

let sqliteStore: SqliteStore;
let credentialStore: CredentialStore;
let agentSessionStore: AgentSessionStore;

export function registerAllHandlers(): void {
  sqliteStore = new SqliteStore();
  credentialStore = new CredentialStore();
  agentSessionStore = new AgentSessionStore();

  registerStorageHandlers(sqliteStore);
  registerCredentialHandlers(credentialStore);
  registerFilesystemHandlers();
  registerPtyHandlers();

  // Register LLM provider adapters
  registerAdapter(new AnthropicAdapter());
  registerAdapter(new OpenAIAdapter('openai'));
  registerAdapter(new OpenAIAdapter('openrouter', 'https://openrouter.ai/api/v1'));
  registerAdapter(new GeminiAdapter());

  // Register agent IPC handlers
  registerAgentHandlers(credentialStore, agentSessionStore);

  // Register MCP handlers (server lifecycle, tool discovery, config persistence)
  registerMcpHandlers();

  // Register git handlers (status, stage, commit, push, pull, branches, watcher)
  registerGitHandlers();

  // Register search handlers (ripgrep search, replace, cancel)
  registerSearchHandlers();

  // Register shell handlers (open-external for browser URLs)
  registerShellHandlers();
}

export function cleanupHandlers(): void {
  cleanupShellHandlers();
  cleanupSearchHandlers();
  cleanupGitHandlers();
  cleanupMcpHandlers();
  cleanupAgentHandlers();
  cleanupPtyHandlers();
  sqliteStore?.close();
  credentialStore?.close();
  agentSessionStore?.close();
  cleanupFilesystemHandlers();
}

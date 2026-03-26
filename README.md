<p align="center">
  <h1 align="center">Nexus IDE</h1>
  <p align="center">
    <strong>An AI-first IDE with a spatial canvas interface</strong>
  </p>
  <p align="center">
    Rethink how you write code. Nexus replaces the traditional tab-and-sidebar IDE with an infinite 2D canvas where your projects, editors, terminals, and AI agents live as connected nodes.
  </p>
</p>

<p align="center">
  <a href="#features">Features</a> &bull;
  <a href="#getting-started">Getting Started</a> &bull;
  <a href="#architecture">Architecture</a> &bull;
  <a href="#roadmap">Roadmap</a> &bull;
  <a href="#contributing">Contributing</a>
</p>

---

## Why Nexus?

Traditional IDEs force you into a fixed layout: one file tree, one editor pane, one terminal. When working across multiple projects with AI assistance, this falls apart.

Nexus takes a different approach. Your entire development environment is an **infinite spatial canvas**. Drop project folders, code editors, terminals, and AI agents as nodes. **Draw edges between them to create context** -- connect an agent to a project and it can read your files; connect it to a terminal and it can run commands. You see everything at once, organized the way you think.

When you want a focused coding session, press `Cmd+Escape` to switch to a traditional IDE layout with split panes, tabs, and panels. Your canvas state is preserved -- switch back anytime.

---

## Features

### Spatial Canvas

The canvas is the heart of Nexus. Built on React Flow, it provides an infinite 2D workspace where every tool is a node you can position, resize, and connect.

- **Infinite pan and zoom** with minimap navigation
- **Five node types**: Project, Editor, Terminal, Agent, and Browser
- **Edge connections** define context boundaries for AI agents
- **Persistent layout** -- your canvas arrangement survives restarts via SQLite
- **Context menu** and **toolbar** for quick node creation
- **Node isolates** -- dynamic bounding boxes that auto-expand around related nodes

### Dual-Mode Interface

Switch seamlessly between two modes without losing state:

| Canvas Mode | IDE Mode |
|---|---|
| Bird's-eye view of all open projects, editors, terminals, and agents | Traditional split-pane layout with sidebar, editor area, and terminal panel |
| Arrange nodes spatially | Tab management with drag-reorder |
| Connect nodes with edges | Sidebar navigation (files, git, search, agent) |

Toggle with `Cmd+Escape` or the "Back to Canvas" button.

### AI Agents

Nexus is built for AI-assisted development from the ground up.

- **Multi-provider support** -- bring your own API keys for:
  - Anthropic Claude
  - OpenAI (GPT-4, o1, etc.)
  - Google Gemini
  - OpenRouter (access 100+ models)
  - Ollama (local models, fully offline)
- **Streaming responses** with real-time token display
- **Tool execution** -- agents can read/write files and run shell commands with approval gates
- **Diff review** -- agent-proposed code changes appear as reviewable diffs you can accept or reject
- **Edge-based context scoping** -- draw an edge from an agent node to a project, editor, or terminal to control exactly what the agent can access
- **Plan mode** -- ask the agent to generate a structured plan before executing; review, edit, or reject before any changes happen
- **Git worktree isolation** -- each agent operates in its own git worktree, so parallel agents never conflict with each other or your working tree
- **Chat history** -- all conversations are persisted in SQLite
- **Message editing** -- edit a previous message and re-run from that point
- **Message queueing** -- stack prompts while the agent is busy
- **Chat forking** -- branch a conversation from any assistant message into a new session
- **Multiple concurrent agents** -- run several agents in parallel, each scoped to different parts of your codebase
- **System prompt customization** -- set custom instructions per agent session

### MCP (Model Context Protocol)

Extend your AI agents with external tools via MCP:

- **Server registry** with lifecycle management (start, stop, restart)
- **Automatic tool discovery** -- MCP tools are registered into agent tool definitions automatically
- **Configuration UI** -- add, remove, and configure MCP servers from settings
- **Persistent config** -- server configurations stored in SQLite

### Code Editor

Powered by Monaco (the engine behind VS Code):

- **Full syntax highlighting** via TextMate grammars for 20+ languages
- **LSP diagnostics** for TypeScript, JavaScript, Python, Go, and Rust
- **Multiple editor nodes** -- open as many editors as you need on the canvas
- **Split panes** -- vertical and horizontal splits in IDE mode
- **File finder** -- `Cmd+P` fuzzy search powered by fzf
- **Tab management** -- drag-reorder, context menus, unsaved change indicators
- **Diff viewer** -- side-by-side diffs with accept/reject controls

### Terminal

Full terminal emulation via xterm.js:

- **Independent shell sessions** -- each terminal node runs its own PTY process
- **Canvas and panel modes** -- terminals live as canvas nodes or in the bottom IDE panel
- **Multi-tab support** -- manage multiple terminal sessions with tab switching
- **Pop-out windows** -- detach a terminal into its own window
- **Session persistence** -- terminal sessions survive canvas/IDE mode switches
- **Full ANSI color support** with scrollback history
- **Clickable links** in terminal output

### Git Integration

Built-in source control without leaving the IDE:

- **Source control panel** -- staged/unstaged file lists with one-click staging
- **Branch management** -- switch branches, view current branch in picker dropdown
- **Full git operations** -- stage, unstage, commit, push, pull
- **Diff viewer** -- syntax-highlighted side-by-side diffs before committing
- **Real-time status** -- file watcher monitors `.git/index` and `.git/HEAD` for instant updates
- **Conflict resolution UI** -- visual merge conflict resolver
- **Branch graph** -- visual branch history
- **File status indicators** -- modified, untracked, and added files shown with color-coded icons
- **Dirty indicator** -- uncommitted change count displayed on project cards
- **Git init** -- initialize new repositories from the UI
- **Worktree support** -- agents operate in isolated worktrees with a merge-back review flow

### Project Management

Work across multiple projects simultaneously:

- **Open local folders** as project nodes on the canvas
- **File tree** with real-time updates via file watcher
- **File operations** -- create, rename, delete, and move files/folders
- **Hidden file toggle** -- show/hide dotfiles per project
- **Multi-project support** -- unlimited open projects with scoped tab management
- **Project pinning** -- pin frequently-used projects for quick access
- **Recent projects list** -- persistent history of recent projects
- **Quick switch** -- `Cmd+K` command palette overlay for fast project switching
- **Project status** -- git branch and dirty status displayed on project cards

### Search

Fast cross-project search powered by ripgrep:

- **Global search** -- search across all files in a project
- **Results panel** -- grouped by file with line previews
- **Search options** -- case sensitivity, regex, whole word matching
- **Glob filters** -- include/exclude patterns for targeted searches
- **Click-to-open** -- results open directly in the editor at the matching line
- **Keyboard shortcut** -- `Cmd+Shift+F`

### Command Palette

Quick access to any action with `Cmd+Shift+P`:

- Search and execute commands across the entire IDE
- Project switching, file opening, git operations, and more

---

## Keyboard Shortcuts

| Shortcut | Action |
|---|---|
| `Cmd+K` | Quick project switch |
| `Cmd+Escape` | Return to canvas from IDE mode |
| `Cmd+P` | File finder |
| `Cmd+Shift+P` | Command palette |
| `Cmd+Shift+A` | Toggle agent sidebar |
| `Cmd+Shift+F` | Global search |
| `Cmd+Shift+G` | Focus git panel |
| `Cmd+\` | Split editor right |
| `Cmd+S` | Save current file |
| `Ctrl+`` ` | Toggle terminal panel |

---

## Getting Started

### Prerequisites

- **Node.js** >= 18
- **pnpm** (package manager)
- Git

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/nexus-ide.git
cd nexus-ide

# Install dependencies
pnpm install

# Start in development mode with hot reload
pnpm dev
```

### Build

```bash
# Production build
pnpm build

# Preview production build
pnpm preview
```

### Testing

```bash
# Run all tests
pnpm test

# Type checking
pnpm typecheck
```

### API Key Setup

Nexus uses a **Bring Your Own Key** model. On first launch, open Settings and add API keys for the providers you want to use. Keys are encrypted at rest using your OS keychain via Electron's safeStorage API.

Supported providers:
- **Anthropic** -- Claude models
- **OpenAI** -- GPT-4, o1, and more
- **Google** -- Gemini models
- **OpenRouter** -- Access 100+ models with a single key
- **Ollama** -- Run models locally (no API key needed)

---

## Architecture

Nexus is an Electron application built with TypeScript, React, and a multi-process architecture.

```
┌─────────────────────────────────────────────────┐
│                  Electron Shell                  │
├──────────────────┬──────────────────────────────┤
│   Main Process   │       Renderer Process        │
│                  │                               │
│  ┌────────────┐  │  ┌─────────────────────────┐  │
│  │ IPC Router │◄─┼──┤ React 19 + Zustand      │  │
│  └─────┬──────┘  │  │                         │  │
│        │         │  │  ┌───────────────────┐   │  │
│  ┌─────▼──────┐  │  │  │  React Flow       │   │  │
│  │  Services  │  │  │  │  (Spatial Canvas)  │   │  │
│  │            │  │  │  └───────────────────┘   │  │
│  │ Git        │  │  │  ┌───────────────────┐   │  │
│  │ Filesystem │  │  │  │  Monaco Editor     │   │  │
│  │ PTY        │  │  │  └───────────────────┘   │  │
│  │ LLM        │  │  │  ┌───────────────────┐   │  │
│  │ MCP        │  │  │  │  xterm.js          │   │  │
│  │ Search     │  │  │  └───────────────────┘   │  │
│  │ SQLite     │  │  └─────────────────────────┘  │
│  └────────────┘  │                               │
├──────────────────┴──────────────────────────────┤
│              Preload (IPC Bridge)                │
│          Context isolation + type safety         │
└─────────────────────────────────────────────────┘
```

### Key Design Decisions

- **Type-safe IPC** -- All inter-process communication is fully typed through a shared types package. No stringly-typed channels.
- **Zustand slices** -- State is organized into domain slices (canvas, editor, terminal, agent, git, project, search, settings) with selector-based subscriptions to minimize re-renders.
- **SQLite persistence** -- Canvas state, agent conversations, and MCP configs are stored in local SQLite databases with debounced writes.
- **Security** -- Context isolation enabled, nodeIntegration disabled, credentials encrypted via OS keychain, path traversal protections on all file operations.

### Tech Stack

| Layer | Technology |
|---|---|
| Desktop shell | Electron 33 |
| UI framework | React 19 |
| Canvas engine | React Flow (@xyflow/react) |
| Code editor | Monaco Editor |
| Terminal | xterm.js + node-pty |
| AI providers | Anthropic SDK, OpenAI SDK, Google GenAI SDK |
| Tool protocol | Model Context Protocol (MCP) SDK |
| State management | Zustand 5 |
| Styling | Tailwind CSS 4 + shadcn/ui |
| Database | better-sqlite3 |
| Search | @vscode/ripgrep |
| File watching | Chokidar |
| Git | simple-git |
| Build system | electron-vite + Turborepo |
| Testing | Vitest |
| Language | TypeScript (strict mode) |
| Package manager | pnpm workspaces |

---

## Project Structure

```
nexus-ide/
├── src/
│   ├── main/                    # Electron main process
│   │   ├── ipc/                 # IPC handler modules
│   │   │   ├── agent.handlers   # AI agent streaming & tool execution
│   │   │   ├── git.handlers     # Git operations
│   │   │   ├── filesystem.handlers
│   │   │   ├── pty.handlers     # Terminal PTY management
│   │   │   ├── search.handlers  # ripgrep search
│   │   │   ├── mcp.handlers     # MCP server lifecycle
│   │   │   └── ...
│   │   └── services/            # Core services
│   │       ├── llm/             # Multi-provider LLM adapters
│   │       ├── mcp/             # MCP server management
│   │       ├── git.service      # Git operations
│   │       ├── pty.service      # Terminal PTY
│   │       └── ...
│   ├── preload/                 # Secure IPC bridge
│   └── renderer/                # React application
│       └── src/
│           ├── components/
│           │   ├── canvas/      # Canvas nodes & infrastructure
│           │   ├── agent/       # AI chat UI components
│           │   ├── editor/      # Monaco editor & tabs
│           │   ├── git/         # Source control UI
│           │   ├── terminal/    # Terminal UI
│           │   ├── project/     # File tree & project UI
│           │   ├── search/      # Search UI
│           │   └── ui/          # shadcn component library
│           ├── stores/          # Zustand state slices
│           └── hooks/           # Custom React hooks
└── packages/
    └── shared/                  # Shared types (IPC contracts, models)
```

---

## Roadmap

### Completed

- [x] Spatial canvas with pan, zoom, and minimap
- [x] Dual-mode interface (canvas + IDE)
- [x] Monaco code editor with syntax highlighting and LSP
- [x] Full terminal emulation with pop-out windows
- [x] Multi-provider AI agent system with streaming
- [x] Tool execution with approval gates
- [x] Agent diff review (accept/reject)
- [x] Plan mode for structured AI workflows
- [x] Git worktree isolation per agent
- [x] Edge-based context scoping
- [x] MCP tool integration
- [x] Git integration (stage, commit, push, pull, branch, diff)
- [x] Global project search (ripgrep)
- [x] Command palette
- [x] Multi-project support
- [x] Chat forking, editing, and queueing
- [x] SQLite persistence for canvas, agents, and settings

### In Progress

- [ ] Git status color indicators in file tree
- [ ] Parallel agent session management improvements

### Planned

- [ ] **Ghost text completions** -- inline LLM suggestions while you type (< 300ms latency target)
- [ ] **AI diagnostics fixes** -- click-to-fix AI suggestions for linting errors
- [ ] **Drag context to agent** -- drag files or errors directly onto agent nodes
- [ ] **Animated tool traces** -- visual edges showing agent read/write operations in real time
- [ ] **Node grouping** -- group nodes into named, collapsible zones
- [ ] **Auto-layout** -- grid, tree, or force-directed automatic node arrangement
- [ ] **Canvas templates** -- save and restore canvas layouts
- [ ] **Browser preview node** -- WebView-based live preview with URL bar and live reload
- [ ] **Light/dark theme toggle** -- full UI theming with customizable color schemes
- [ ] **Custom keybindings** -- VS Code-compatible keybinding configuration
- [ ] **User preferences panel** -- centralized settings for editor, terminal, and canvas behavior

### Future Vision

- [ ] **Real-time collaboration** -- CRDT-based multiplayer canvas editing
- [ ] **Pipeline nodes** -- visual multi-step agent automation builders
- [ ] **Voice commands** -- voice interface for agent interaction
- [ ] **VS Code extension compatibility** -- run a subset of VS Code extensions
- [ ] **Cloud sync** -- workspace state sync across devices
- [ ] **Team features** -- shared templates, team model configs, usage dashboards

---

## Contributing

Nexus is in active development. Contributions are welcome!

```bash
# Fork and clone the repo
git clone https://github.com/your-org/nexus-ide.git

# Install dependencies
pnpm install

# Start dev server with hot reload
pnpm dev

# Run tests
pnpm test

# Type check
pnpm typecheck
```

### Development Notes

- The project uses **pnpm workspaces** with a shared types package
- All IPC channels are typed through `packages/shared` -- add new IPC contracts there
- UI components use **shadcn/ui** with Tailwind CSS 4 and oklch color space
- State management uses **Zustand slices** -- add new domain state as a new slice

---

## License

[MIT](LICENSE)

---

<p align="center">
  <sub>Built with Electron, React, Monaco, and a lot of AI assistance.</sub>
</p>

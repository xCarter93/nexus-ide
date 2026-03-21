const ICON_BASE = '/icons/material';

// File extension to material-icon-theme icon name mapping
const EXT_MAP: Record<string, string> = {
  ts: 'typescript',
  tsx: 'react_ts',
  js: 'javascript',
  jsx: 'react',
  json: 'json',
  md: 'markdown',
  css: 'css',
  scss: 'sass',
  less: 'less',
  html: 'html',
  svg: 'svg',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  ico: 'image',
  py: 'python',
  rb: 'ruby',
  go: 'go',
  rs: 'rust',
  java: 'java',
  c: 'c',
  cpp: 'cpp',
  h: 'c',
  hpp: 'cpp',
  cs: 'csharp',
  swift: 'swift',
  kt: 'kotlin',
  sh: 'console',
  bash: 'console',
  zsh: 'console',
  yml: 'yaml',
  yaml: 'yaml',
  toml: 'settings',
  xml: 'xml',
  sql: 'database',
  graphql: 'graphql',
  gql: 'graphql',
  dockerfile: 'docker',
  gitignore: 'git',
  env: 'tune',
  lock: 'lock',
  log: 'log',
  txt: 'document',
  pdf: 'pdf',
  zip: 'zip',
  tar: 'zip',
  gz: 'zip',
  wasm: 'assembly',
  vue: 'vue',
  svelte: 'svelte',
  astro: 'astro',
};

// Special file name mappings
const NAME_MAP: Record<string, string> = {
  'package.json': 'nodejs',
  'tsconfig.json': 'tsconfig',
  '.gitignore': 'git',
  '.eslintrc': 'eslint',
  '.eslintrc.js': 'eslint',
  '.eslintrc.json': 'eslint',
  'eslint.config.js': 'eslint',
  'eslint.config.mjs': 'eslint',
  '.prettierrc': 'prettier',
  'prettier.config.js': 'prettier',
  'vite.config.ts': 'vite',
  'vite.config.js': 'vite',
  'vitest.config.ts': 'vitest',
  'vitest.config.js': 'vitest',
  'tailwind.config.ts': 'tailwindcss',
  'tailwind.config.js': 'tailwindcss',
  'postcss.config.js': 'postcss',
  'webpack.config.js': 'webpack',
  'docker-compose.yml': 'docker',
  'docker-compose.yaml': 'docker',
  'Dockerfile': 'docker',
  'Makefile': 'settings',
  'LICENSE': 'certificate',
  'README.md': 'readme',
  '.env': 'tune',
  '.env.local': 'tune',
  '.env.development': 'tune',
  '.env.production': 'tune',
  'pnpm-lock.yaml': 'lock',
  'package-lock.json': 'lock',
  'yarn.lock': 'lock',
};

// Folder name mappings
const FOLDER_MAP: Record<string, string> = {
  src: 'folder-src',
  lib: 'folder-lib',
  dist: 'folder-dist',
  build: 'folder-dist',
  out: 'folder-dist',
  test: 'folder-test',
  tests: 'folder-test',
  __tests__: 'folder-test',
  node_modules: 'folder-node',
  components: 'folder-components',
  hooks: 'folder-hook',
  utils: 'folder-utils',
  helpers: 'folder-helper',
  types: 'folder-type',
  styles: 'folder-css',
  css: 'folder-css',
  assets: 'folder-images',
  images: 'folder-images',
  icons: 'folder-images',
  public: 'folder-public',
  config: 'folder-config',
  docs: 'folder-docs',
  api: 'folder-api',
  app: 'folder-app',
  pages: 'folder-views',
  views: 'folder-views',
  layouts: 'folder-layout',
  middleware: 'folder-middleware',
  plugins: 'folder-plugin',
  scripts: 'folder-scripts',
  packages: 'folder-packages',
  '.git': 'folder-git',
  '.github': 'folder-github',
  '.vscode': 'folder-vscode',
};

function getIconName(name: string, isDirectory: boolean, isOpen?: boolean): string {
  if (isDirectory) {
    const lowerName = name.toLowerCase();
    const folderIcon = FOLDER_MAP[lowerName] ?? FOLDER_MAP[name];
    if (folderIcon) {
      return isOpen ? `${folderIcon}-open` : folderIcon;
    }
    return isOpen ? 'folder-open' : 'folder';
  }

  // Check special file names first
  const nameIcon = NAME_MAP[name] ?? NAME_MAP[name.toLowerCase()];
  if (nameIcon) return nameIcon;

  // Check extension
  const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : undefined;
  if (ext && EXT_MAP[ext]) return EXT_MAP[ext];

  return 'file';
}

interface FileIconProps {
  name: string;
  isDirectory: boolean;
  isOpen?: boolean;
}

export function FileIcon({ name, isDirectory, isOpen }: FileIconProps) {
  const iconName = getIconName(name, isDirectory, isOpen);

  return (
    <img
      src={`${ICON_BASE}/${iconName}.svg`}
      alt=""
      className="h-4 w-4 shrink-0"
      draggable={false}
      onError={(e) => {
        // Fallback to generic icon if specific one not found
        const fallback = isDirectory ? 'folder' : 'file';
        if (!e.currentTarget.src.endsWith(`/${fallback}.svg`)) {
          e.currentTarget.src = `${ICON_BASE}/${fallback}.svg`;
        }
      }}
    />
  );
}

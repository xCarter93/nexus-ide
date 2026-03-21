import { type FC, useState } from 'react';
import { FolderOpen, Search, GitBranch, Blocks } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@renderer/components/ui/tooltip';

const icons = [
  { id: 'explorer', Icon: FolderOpen, label: 'Explorer' },
  { id: 'search', Icon: Search, label: 'Search' },
  { id: 'source-control', Icon: GitBranch, label: 'Source Control' },
  { id: 'extensions', Icon: Blocks, label: 'Extensions' },
] as const;

export const ActivityBar: FC = () => {
  const [activeId, setActiveId] = useState<string>('explorer');

  return (
    <TooltipProvider delayDuration={500}>
      <div className="flex flex-col items-center w-12 bg-card border-r border-border py-2" role="toolbar" aria-label="Activity Bar">
        {icons.map(({ id, Icon, label }) => (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <button
                onClick={() => setActiveId(id)}
                className={`relative flex items-center justify-center w-full h-10 transition-colors ${
                  activeId === id
                    ? 'text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
                aria-label={label}
              >
                {activeId === id && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary" />
                )}
                <Icon size={20} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-ide-label">
              {label}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
};

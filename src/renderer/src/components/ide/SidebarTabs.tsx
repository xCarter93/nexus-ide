import { type FC } from 'react';
import { FolderTree, GitBranch, Search } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@renderer/components/ui/tooltip';
import { useAppStore } from '@renderer/stores';

const tabs = [
  { id: 'explorer' as const, label: 'Files', icon: FolderTree },
  { id: 'git' as const, label: 'Git', icon: GitBranch },
  { id: 'search' as const, label: 'Search', icon: Search },
];

export const SidebarTabs: FC = () => {
  const activeSidebarTab = useAppStore((s) => s.activeSidebarTab);
  const setActiveSidebarTab = useAppStore((s) => s.setActiveSidebarTab);

  return (
    <div className="flex border-b border-sidebar-border">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = activeSidebarTab === tab.id;

        return (
          <Tooltip key={tab.id}>
            <TooltipTrigger asChild>
              <button
                className={`w-9 h-8 flex items-center justify-center transition-colors ${
                  isActive
                    ? 'border-b-2 border-primary text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
                onClick={() => setActiveSidebarTab(tab.id)}
              >
                <Icon className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{tab.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </div>
  );
};

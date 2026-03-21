import { Eye, EyeOff, ChevronsDownUp, FilePlus, FolderPlus } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@renderer/components/ui/tooltip';
import { useAppStore } from '@renderer/stores';

interface ProjectToolbarProps {
  projectId: string;
  onNewFile: () => void;
  onNewFolder: () => void;
}

export function ProjectToolbar({ projectId, onNewFile, onNewFolder }: ProjectToolbarProps) {
  const showHidden = useAppStore((s) => s.showHiddenFiles);
  const toggleHidden = useAppStore((s) => s.toggleHiddenFiles);
  const collapseAll = useAppStore((s) => s.collapseAllFolders);

  return (
    <TooltipProvider delayDuration={500}>
      <div className="flex items-center gap-0.5 px-3 py-1 border-b border-border">
        <ToolbarBtn
          icon={showHidden ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
          tooltip={showHidden ? 'Hide Hidden Files' : 'Show Hidden Files'}
          onClick={toggleHidden}
        />
        <ToolbarBtn
          icon={<ChevronsDownUp className="h-3.5 w-3.5" />}
          tooltip="Collapse All"
          onClick={() => collapseAll(projectId)}
        />
        <div className="flex-1" />
        <ToolbarBtn
          icon={<FilePlus className="h-3.5 w-3.5" />}
          tooltip="New File"
          onClick={onNewFile}
        />
        <ToolbarBtn
          icon={<FolderPlus className="h-3.5 w-3.5" />}
          tooltip="New Folder"
          onClick={onNewFolder}
        />
      </div>
    </TooltipProvider>
  );
}

function ToolbarBtn({ icon, tooltip, onClick }: { icon: React.ReactNode; tooltip: string; onClick: () => void }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={onClick}>
          {icon}
        </Button>
      </TooltipTrigger>
      <TooltipContent className="text-ide-label">{tooltip}</TooltipContent>
    </Tooltip>
  );
}

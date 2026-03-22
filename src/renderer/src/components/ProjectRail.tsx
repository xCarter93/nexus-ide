import { type FC } from 'react';
import { FolderOpen, Layout } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@renderer/components/ui/tooltip';
import { useAppStore } from '@renderer/stores';

export const ProjectRail: FC = () => {
  const openProjects = useAppStore((s) => s.openProjects);
  const activeProjectId = useAppStore((s) => s.activeProjectId);
  const setActiveProject = useAppStore((s) => s.setActiveProject);

  return (
    <TooltipProvider delayDuration={500}>
      <div className="flex flex-col items-center w-12 bg-card border-r border-border py-2 gap-1" role="toolbar" aria-label="Projects">
        {/* Canvas button — always first */}
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              onClick={() => setActiveProject(null)}
              className={`relative flex items-center justify-center w-full h-10 transition-colors ${
                activeProjectId === null
                  ? 'text-accent-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`}
              aria-label="Canvas"
            >
              {activeProjectId === null && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary" />
              )}
              <Layout size={20} />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" className="text-ide-label">
            Canvas
          </TooltipContent>
        </Tooltip>

        {openProjects.length > 0 && (
          <div className="w-6 border-t border-border" />
        )}

        {/* One icon per open project */}
        {openProjects.map((project) => (
          <Tooltip key={project.id}>
            <TooltipTrigger asChild>
              <button
                onClick={() => setActiveProject(project.id)}
                className={`relative flex items-center justify-center w-full h-10 transition-colors ${
                  activeProjectId === project.id
                    ? 'text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                }`}
                aria-label={project.name}
              >
                {activeProjectId === project.id && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary" />
                )}
                <FolderOpen size={20} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="text-ide-label">
              {project.name}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
};

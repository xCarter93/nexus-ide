import { type FC } from 'react';
import { useReactFlow } from '@xyflow/react';
import { FolderOpen } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';

export const WelcomeScreen: FC = () => {
  const rfInstance = useReactFlow();
  const recentProjects = useAppStore((s) => s.recentProjects);

  const handleOpenFolder = async () => {
    const folderPath = await window.nexus.invoke('fs:open-folder-dialog');
    if (folderPath) {
      const store = useAppStore.getState();
      const projectId = store.openProject(folderPath);
      const center = rfInstance.screenToFlowPosition({
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      const folderName = folderPath.split('/').pop() || 'Project';
      useAppStore.getState().addProjectToCanvas(projectId, folderName, center);
    }
  };

  const handleOpenRecent = async (rootPath: string) => {
    const store = useAppStore.getState();
    const projectId = store.openProject(rootPath);
    const center = rfInstance.screenToFlowPosition({
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    const folderName = rootPath.split('/').pop() || 'Project';
    useAppStore.getState().addProjectToCanvas(projectId, folderName, center);
  };

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
      <div className="flex flex-col items-center gap-6 max-w-md">
        {/* Icon */}
        <FolderOpen className="h-12 w-12 text-muted-foreground/50" />

        {/* Heading */}
        <h2 className="text-ide-display font-semibold text-foreground">
          Welcome to Nexus
        </h2>

        {/* Body */}
        <p className="text-ide-body text-muted-foreground text-center">
          Open a project folder to get started, or pick up where you left off.
        </p>

        {/* Primary CTA */}
        <Button
          className="pointer-events-auto"
          onClick={handleOpenFolder}
        >
          Open Folder
        </Button>

        {/* Recent projects */}
        {recentProjects.length > 0 && (
          <div className="w-full mt-6 pointer-events-auto">
            <h3 className="text-ide-heading font-semibold text-foreground mb-3">
              Recent Projects
            </h3>
            <ul className="space-y-1">
              {recentProjects.slice(0, 5).map((project) => {
                const displayPath = project.rootPath.replace(/^\/Users\/[^/]+/, '~');
                return (
                  <li key={project.rootPath}>
                    <button
                      className="w-full text-left px-3 py-1.5 rounded-[var(--radius)] hover:bg-accent hover:text-accent-foreground flex items-center gap-3 group"
                      onClick={() => handleOpenRecent(project.rootPath)}
                    >
                      <span className="text-ide-body text-foreground group-hover:text-accent-foreground">
                        {project.name}
                      </span>
                      <span className="text-ide-label text-muted-foreground truncate flex-1 text-right">
                        {displayPath}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* No recent projects */}
        {recentProjects.length === 0 && (
          <p className="text-ide-label text-muted-foreground mt-4">No recent projects</p>
        )}
      </div>
    </div>
  );
};

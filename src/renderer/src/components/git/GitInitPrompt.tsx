import { type FC, useState } from 'react';
import { GitBranch } from 'lucide-react';
import { Alert, AlertTitle, AlertDescription } from '@renderer/components/ui/alert';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';

interface GitInitPromptProps {
  projectPath: string;
}

export const GitInitPrompt: FC<GitInitPromptProps> = ({ projectPath }) => {
  const [initializing, setInitializing] = useState(false);
  const refreshGitStatus = useAppStore((s) => s.refreshGitStatus);
  const checkIsGitRepo = useAppStore((s) => s.checkIsGitRepo);

  const handleInit = async () => {
    setInitializing(true);
    try {
      await window.nexus.invoke('git:init', projectPath);
      await checkIsGitRepo(projectPath);
      await refreshGitStatus(projectPath);
    } catch (err) {
      console.error('Failed to initialize git:', err);
    } finally {
      setInitializing(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center p-4">
      <Alert className="max-w-[280px] flex flex-col items-center text-center gap-3 py-6">
        <GitBranch className="h-12 w-12 text-muted-foreground" />
        <AlertTitle className="text-ide-heading font-semibold">
          Start tracking changes
        </AlertTitle>
        <AlertDescription className="text-ide-body text-muted-foreground">
          This project isn't using version control yet. Initialize git to start tracking your changes.
        </AlertDescription>
        <Button
          onClick={handleInit}
          disabled={initializing}
          className="mt-2"
        >
          {initializing ? 'Initializing...' : 'Start tracking changes'}
        </Button>
      </Alert>
    </div>
  );
};

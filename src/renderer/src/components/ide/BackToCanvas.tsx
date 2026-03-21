import { type FC } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import { useAppStore } from '@renderer/stores';

export const BackToCanvas: FC = () => {
  const setActiveProject = useAppStore((s) => s.setActiveProject);

  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-8 gap-2 text-ide-label text-muted-foreground hover:text-foreground w-full justify-start px-4"
      onClick={() => setActiveProject(null)}
    >
      <ArrowLeft className="h-3.5 w-3.5" />
      Back to Canvas
    </Button>
  );
};

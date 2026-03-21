import { AlertTriangle } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';

interface ProjectErrorStateProps {
  path: string;
  onRelocate: () => void;
  onRemove: () => void;
}

export function ProjectErrorState({ path, onRelocate, onRemove }: ProjectErrorStateProps) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 p-6 text-center">
      <AlertTriangle className="h-8 w-8 text-destructive" />
      <h3 className="text-ide-heading text-foreground">Folder not found</h3>
      <p className="text-ide-body text-muted-foreground">
        The folder at {path} is no longer accessible. Relocate it or remove this node.
      </p>
      <div className="flex gap-2 mt-2">
        <Button variant="default" size="sm" onClick={onRelocate}>Relocate Folder</Button>
        <Button variant="outline" size="sm" className="text-destructive border-destructive" onClick={onRemove}>Remove Node</Button>
      </div>
    </div>
  );
}

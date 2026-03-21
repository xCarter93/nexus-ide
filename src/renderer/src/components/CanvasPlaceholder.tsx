import { type FC } from 'react';

export const CanvasPlaceholder: FC = () => {
  return (
    <div className="flex-1 flex items-center justify-center bg-background">
      <div className="text-center">
        <h1 className="text-ide-display font-semibold text-foreground">Nexus IDE</h1>
        <p className="text-ide-body text-muted-foreground mt-2">
          Foundation ready. Canvas arrives in Phase 2.
        </p>
      </div>
    </div>
  );
};

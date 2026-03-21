import { type FC } from 'react';
import { GitBranch } from 'lucide-react';

export const StatusBar: FC = () => {
  return (
    <div className="flex items-center justify-between h-6 bg-card border-t border-border px-2 text-muted-foreground text-ide-label">
      <div className="flex items-center gap-1">
        <GitBranch size={12} />
        <span>main</span>
      </div>
      <span>Nexus IDE v0.1.0</span>
    </div>
  );
};

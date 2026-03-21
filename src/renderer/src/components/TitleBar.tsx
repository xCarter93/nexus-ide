import { type FC } from 'react';

export const TitleBar: FC = () => {
  return (
    <div
      className="flex items-center justify-center h-9 bg-card border-b border-border select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      <span className="text-ide-heading font-semibold text-foreground pl-20">
        Nexus IDE
      </span>
    </div>
  );
};

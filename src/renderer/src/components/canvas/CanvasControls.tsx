import { memo } from 'react';
import { Controls } from '@xyflow/react';

const CanvasControlsComponent = () => {
  return (
    <Controls
      position="bottom-left"
      showInteractive={false}
      style={{
        borderRadius: 'var(--radius-md)',
        border: '1px solid var(--border)',
        backgroundColor: 'var(--card)',
      }}
    />
  );
};

export const CanvasControls = memo(CanvasControlsComponent);

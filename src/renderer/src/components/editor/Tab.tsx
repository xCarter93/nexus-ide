import { forwardRef, useState, type MouseEvent, type DragEvent } from 'react';
import { X } from 'lucide-react';
import { cn } from '@renderer/lib/utils';
import type { EditorTab } from '@renderer/stores/editor.slice';

interface TabProps {
  tab: EditorTab;
  isActive: boolean;
  groupId: string;
  index: number;
  onActivate: () => void;
  onClose: () => void;
  onDoubleClick: () => void;
}

export const Tab = forwardRef<HTMLDivElement, TabProps>(function Tab(
  { tab, isActive, groupId, index, onActivate, onClose, onDoubleClick },
  ref
) {
  const [isHovered, setIsHovered] = useState(false);

  const fileName = tab.filePath.split('/').pop() ?? 'untitled';

  const handleClose = (e: MouseEvent): void => {
    e.stopPropagation();
    onClose();
  };

  const handleMouseDown = (e: MouseEvent): void => {
    // Middle-click closes tab
    if (e.button === 1) {
      e.preventDefault();
      onClose();
    }
  };

  const handleDragStart = (e: DragEvent): void => {
    e.dataTransfer.setData(
      'application/nexus-tab',
      JSON.stringify({ tabId: tab.id, sourceGroupId: groupId, sourceIndex: index })
    );
    e.dataTransfer.effectAllowed = 'move';
  };

  const showCloseButton = isHovered || isActive;
  const showDirtyDot = tab.isDirty && !isHovered;

  return (
    <div
      ref={ref}
      role="tab"
      draggable={false}
      aria-selected={isActive}
      className={cn(
        'flex items-center gap-1 px-3 h-[36px] min-w-[80px] max-w-[200px] cursor-grab active:cursor-grabbing select-none shrink-0',
        isActive
          ? 'bg-background border-b-2 border-primary'
          : 'bg-card hover:bg-accent'
      )}
      onClick={onActivate}
      onDoubleClick={onDoubleClick}
      onMouseDown={handleMouseDown}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onPointerDown={(e) => {
        if (e.button === 0) {
          e.currentTarget.draggable = true;
        } else {
          e.currentTarget.draggable = false;
        }
      }}
      onDragStart={handleDragStart}
      onDragEnd={(e) => {
        e.currentTarget.draggable = false;
      }}
    >
      <span
        className={cn(
          'text-[13px] truncate flex-1',
          tab.isPreview && 'italic'
        )}
      >
        {fileName}
      </span>

      {showDirtyDot && (
        <span className="w-2 h-2 bg-primary rounded-full shrink-0" />
      )}

      {showCloseButton && !showDirtyDot && (
        <button
          type="button"
          className="p-0.5 rounded text-muted-foreground hover:text-foreground hover:bg-accent shrink-0"
          onClick={handleClose}
          aria-label={`Close ${fileName}`}
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
});

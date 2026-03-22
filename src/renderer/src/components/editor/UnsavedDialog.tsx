import { type FC } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@renderer/components/ui/dialog';
import { Button } from '@renderer/components/ui/button';
import type { EditorTab } from '@renderer/stores/editor.slice';

interface UnsavedDialogProps {
  tab: EditorTab | null; // null = closed
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
}

export const UnsavedDialog: FC<UnsavedDialogProps> = ({ tab, onSave, onDiscard, onCancel }) => {
  const fileName = tab ? tab.filePath.split('/').pop() ?? 'this file' : 'this file';

  return (
    <Dialog
      open={tab !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Unsaved Changes</DialogTitle>
          <DialogDescription>
            You have unsaved changes to {fileName}. Discard them?
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancel}>
            Keep Editing
          </Button>
          <Button variant="destructive" onClick={onDiscard}>
            Don't Save
          </Button>
          <Button onClick={onSave}>Save File</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

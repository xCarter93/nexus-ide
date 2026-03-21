import { type FC } from 'react';
import { type LucideIcon } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@renderer/components/ui/tooltip';

interface NodeTrayItemProps {
  icon: LucideIcon;
  label: string;
  isActive?: boolean;
  onClick: () => void;
}

export const NodeTrayItem: FC<NodeTrayItemProps> = ({ icon: Icon, label, isActive, onClick }) => {
  return (
    <Tooltip delayDuration={300}>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={`h-9 w-9 shrink-0 ${isActive ? 'border-b-2 border-primary rounded-none' : ''}`}
          onClick={onClick}
        >
          <Icon className="h-4 w-4" />
        </Button>
      </TooltipTrigger>
      <TooltipContent className="text-ide-label">
        {label}
      </TooltipContent>
    </Tooltip>
  );
};

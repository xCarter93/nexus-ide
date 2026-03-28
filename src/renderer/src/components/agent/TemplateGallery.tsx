/**
 * TemplateGallery -- Popover grid of agent templates from .nexus/agents/*.md.
 * Shows "Blank Agent" card first, then loaded templates.
 * Empty state guidance when no templates found.
 */
import { useState, useEffect } from 'react';
import { ScrollArea } from '@renderer/components/ui/scroll-area';
import type { AgentDefinition } from '@nexus-ide/shared';

interface TemplateGalleryProps {
  projectPath?: string;
  onSelect: (definition: AgentDefinition | null) => void; // null = blank agent
}

/** Generate a consistent color from template name hash */
function nameToColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash) % 360;
  return `oklch(0.65 0.15 ${hue})`;
}

function TemplateCard({
  name,
  description,
  model,
  color,
  onClick,
}: {
  name: string;
  description: string;
  model?: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-start gap-3 rounded-lg border bg-card p-3 text-left hover:border-primary transition-colors duration-200 cursor-pointer w-full"
      aria-label={`${name}: ${description}`}
    >
      {/* Icon circle */}
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white text-sm font-semibold"
        style={{ backgroundColor: color }}
        aria-hidden="true"
      >
        {name.charAt(0).toUpperCase()}
      </div>
      {/* Text content */}
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-semibold text-foreground truncate">{name}</div>
        <div className="text-[11px] text-muted-foreground line-clamp-1">{description}</div>
        {model && (
          <span className="mt-1 inline-block rounded bg-muted px-1.5 py-0.5 text-[11px] font-mono text-muted-foreground">
            {model}
          </span>
        )}
      </div>
    </button>
  );
}

export function TemplateGallery({ projectPath, onSelect }: TemplateGalleryProps) {
  const [definitions, setDefinitions] = useState<AgentDefinition[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    window.nexus
      .invoke('agent:load-definitions', projectPath)
      .then((defs: AgentDefinition[]) => setDefinitions(defs))
      .catch(() => setDefinitions([]))
      .finally(() => setLoading(false));
  }, [projectPath]);

  return (
    <ScrollArea className="max-h-[360px]">
      <div className="grid grid-cols-2 gap-4 p-4 w-[400px]">
        {/* Blank Agent always first */}
        <TemplateCard
          name="Blank Agent"
          description="Start with an empty conversation"
          color="oklch(0.45 0.085 224.283)"
          onClick={() => onSelect(null)}
        />

        {/* Loaded templates */}
        {definitions.map((def) => (
          <TemplateCard
            key={def.filePath}
            name={def.name}
            description={def.description}
            model={def.model}
            color={nameToColor(def.name)}
            onClick={() => onSelect(def)}
          />
        ))}

        {/* Empty state (when no templates and not loading) */}
        {!loading && definitions.length === 0 && (
          <div className="col-span-2 py-6 text-center">
            <p className="text-[13px] text-muted-foreground">No agent templates found</p>
            <p className="mt-1 text-[11px] text-muted-foreground/60">
              Create .nexus/agents/ in your project to add templates
            </p>
          </div>
        )}
      </div>
    </ScrollArea>
  );
}

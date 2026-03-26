import { type FC, useState, useCallback, useEffect } from 'react';
import { Settings2 } from 'lucide-react';
import { Button } from '@renderer/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@renderer/components/ui/dialog';
import { useAppStore } from '@renderer/stores';
import { AgentSessionList } from '@renderer/components/agent/AgentSessionList';
import { AgentChat } from '@renderer/components/agent/AgentChat';
import { AgentModelPicker } from '@renderer/components/agent/AgentModelPicker';
import { ApiKeySettings } from '@renderer/components/settings/ApiKeySettings';
import { McpSettings } from '@renderer/components/mcp/McpSettings';
import { Separator } from '@renderer/components/ui/separator';

interface AgentSidebarProps {
  projectId: string;
}

export const AgentSidebar: FC<AgentSidebarProps> = ({ projectId }) => {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const activeId = useAppStore((s) => s.sidebarActiveAgentId);
  const sessions = useAppStore((s) => s.agentSessions);
  const session = activeId ? sessions[activeId] ?? null : null;

  // Auto-select first session if none active
  useEffect(() => {
    if (!activeId) {
      const allSessions = Object.values(sessions);
      const projectSessions = allSessions.filter((s) => s.projectId === projectId);
      if (projectSessions.length > 0) {
        useAppStore.getState().setSidebarActiveAgentId(projectSessions[0].id);
      }
    }
  }, [activeId, sessions, projectId]);

  const handleProviderChange = useCallback(
    (providerId: string) => {
      if (activeId && session) {
        useAppStore.getState().updateAgentModel(activeId, providerId, session.modelId);
      }
    },
    [activeId, session],
  );

  const handleModelChange = useCallback(
    (modelId: string) => {
      if (activeId && session) {
        useAppStore.getState().updateAgentModel(activeId, session.providerId, modelId);
      }
    },
    [activeId, session],
  );

  return (
    <div className="h-full flex flex-col bg-sidebar min-w-0 overflow-hidden">
      {/* Header */}
      <div className="h-9 flex items-center justify-between px-3 border-b border-border shrink-0">
        <span className="text-ide-heading font-medium">Agent</span>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={() => setSettingsOpen(true)}
          aria-label="Agent settings"
        >
          <Settings2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      {/* Session tabs */}
      <AgentSessionList
        projectId={projectId}
        onNeedSettings={() => setSettingsOpen(true)}
      />

      {/* Model bar */}
      {session && (
        <div className="px-3 py-1.5 border-b border-border shrink-0">
          <AgentModelPicker
            providerId={session.providerId}
            modelId={session.modelId}
            onProviderChange={handleProviderChange}
            onModelChange={handleModelChange}
            compact
          />
        </div>
      )}

      {/* Chat area */}
      <div className="flex-1 min-h-0">
        {session && activeId ? (
          <AgentChat sessionId={activeId} />
        ) : (
          <div className="flex items-center justify-center h-full text-center px-4">
            <div>
              <p className="text-sm text-muted-foreground">No agent sessions</p>
              <p className="text-xs text-muted-foreground/70 mt-1">
                Create a new agent session to start chatting with AI.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Settings dialog */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto">
          <DialogTitle className="sr-only">Agent Settings</DialogTitle>
          <ApiKeySettings />
          <Separator className="my-4" />
          <McpSettings />
        </DialogContent>
      </Dialog>
    </div>
  );
};

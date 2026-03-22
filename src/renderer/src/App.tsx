import { AppShell } from './components/AppShell';
import { PopOutTerminal } from './components/terminal/PopOutTerminal';

export function App() {
  const urlParams = new URLSearchParams(window.location.search);
  const mode = urlParams.get('mode');
  const popOutSessionId = urlParams.get('sessionId');

  if (mode === 'terminal' && popOutSessionId) {
    return <PopOutTerminal sessionId={popOutSessionId} />;
  }

  return <AppShell />;
}

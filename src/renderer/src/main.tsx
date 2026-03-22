// Monaco workers and theme must be configured before any editor code runs
import './components/editor/monaco-workers';
import './lib/monaco-theme';

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

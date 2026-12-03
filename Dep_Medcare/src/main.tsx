import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './faivra-dashboard.css';
import './dashboard/medcare-dashboard.css';
import { App } from './App.tsx';
import { applyPrefs, loadPrefs, watchSystemTheme } from './lib/theme';

applyPrefs(loadPrefs()); // Before render, so the saved mode/colour shows without a flash.
watchSystemTheme(loadPrefs);

const container = document.getElementById('root');
if (!container) throw new Error('Missing <div id="root"> in index.html');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

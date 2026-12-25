import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/marcellus/400.css';
import '@fontsource-variable/inter';
import './styles.css';
import { App } from './App';
import { unlockNarration } from './narration';

// iOS only lets speech start from a tap: unlock narration on the first one.
window.addEventListener('pointerdown', unlockNarration, { once: true, capture: true });

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

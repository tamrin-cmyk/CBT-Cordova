// Patch to prevent "Cannot set property fetch of #<Window> which has only a getter" error
// in sandboxed iframe environments (such as embedded Google Forms) or under specific browser settings.
try {
  const originalFetch = window.fetch;
  let currentFetch = originalFetch;
  Object.defineProperty(window, 'fetch', {
    get() {
      return currentFetch;
    },
    set(value) {
      currentFetch = value;
    },
    configurable: true,
    enumerable: true,
  });
} catch (e) {
  console.warn('Could not redefine window.fetch:', e);
}

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

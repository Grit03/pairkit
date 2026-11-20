import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ToastProvider } from './ui/toast';
import './index.css';

// macOS draws traffic lights top-left, Windows/Linux the overlay top-right.
document.documentElement.dataset.platform = navigator.userAgent.includes('Mac')
  ? 'mac'
  : 'other';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ToastProvider>
      <App />
    </ToastProvider>
  </StrictMode>,
);

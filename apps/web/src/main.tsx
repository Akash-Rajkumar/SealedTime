import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';

async function bootstrap() {
  const mocks = import.meta.glob('./mocks/browser.ts');
  if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true') {
    await (mocks['./mocks/browser.ts'] as (() => Promise<unknown>) | undefined)?.();
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}

void bootstrap();

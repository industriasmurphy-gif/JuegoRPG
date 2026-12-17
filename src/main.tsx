import { Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

declare global {
  interface Window {
    __logBootEvent?: (step: string, detail?: string) => void;
  }
}

function importAppWithRetry(attempt = 0): Promise<{ default: React.ComponentType }> {
  const loader =
    attempt === 0 || !import.meta.env.DEV
      ? () => import('./App.tsx')
      : () =>
          import(
            /* @vite-ignore */ `/src/App.tsx?retry=${attempt}&t=${Date.now()}`
          ) as Promise<{ default: React.ComponentType }>;

  return loader().catch((err) => {
    window.__logBootEvent?.(
      'WARN_app_import_retry',
      `attempt=${attempt + 1} err=${err instanceof Error ? err.message : String(err)}`,
    );
    if (attempt >= 4) throw err;
    return new Promise((resolve, reject) => {
      window.setTimeout(() => {
        importAppWithRetry(attempt + 1).then(resolve, reject);
      }, (attempt + 1) * 900);
    });
  });
}

const LazyApp = lazy(() => importAppWithRetry());

window.__logBootEvent?.('02_main_executed');

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <Suspense fallback={null}>
      <LazyApp />
    </Suspense>
  </ErrorBoundary>,
);

window.__logBootEvent?.('03_react_root_rendered');

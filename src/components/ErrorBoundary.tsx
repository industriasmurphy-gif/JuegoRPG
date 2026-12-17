import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ocurrió un error inesperado.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
    window.__logBootEvent?.(
      'ERR_react_boundary',
      `${error?.message || 'unknown'} | ${info?.componentStack?.slice(0, 180) || ''}`,
    );
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-amber-500/35 bg-slate-900/95 p-6 text-center shadow-2xl">
            <h1 className="text-lg font-bold text-amber-300 mb-2">
              Algo salió mal en Elid: Crónicas del Alba
            </h1>
            <p className="text-sm text-slate-300 mb-4">
              Tu progreso local sigue a salvo. Recarga para continuar jugando.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors cursor-pointer"
            >
              Recargar juego
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

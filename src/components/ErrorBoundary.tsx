import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Something went wrong while loading Pinoy Flix.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) message = parsed.error;
    } catch {
      if (error.message) message = error.message;
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Pinoy Flix ErrorBoundary:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--pf-canvas)] p-6 text-[var(--pf-text-ink)]">
        <div className="w-full max-w-md rounded-2xl border border-[var(--pf-border)] bg-[var(--pf-surface)] p-6 text-center">
          <AlertCircle
            className="mx-auto h-8 w-8 text-[var(--pf-danger)]"
            aria-hidden="true"
          />
          <h1 className="font-display mt-3 text-xl font-semibold">
            Unable to load screen
          </h1>
          <p className="mt-2 text-sm text-[var(--pf-text-muted)]">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[var(--pf-accent)] px-5 py-2 text-sm font-semibold text-[var(--pf-accent-contrast)] hover:bg-[var(--pf-accent-hover)]"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Reload App</span>
          </button>
        </div>
      </div>
    );
  }
}

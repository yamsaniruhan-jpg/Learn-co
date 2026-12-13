import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showDetails: boolean;
  isChunkError: boolean;
}

const CHUNK_RELOAD_GUARD_KEY = 'learnco_chunk_reload_at';
const CHUNK_ERROR_RE =
  /Failed to fetch dynamically imported module|Importing a module script failed|Loading chunk|Outdated Optimize Dep/i;

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
    showDetails: false,
    isChunkError: false,
  };

  public static getDerivedStateFromError(error: Error): Partial<State> {
    const isChunkError = CHUNK_ERROR_RE.test(error?.message || '');
    return { hasError: true, error, isChunkError };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
    const isChunkError = CHUNK_ERROR_RE.test(error?.message || '');
    this.setState({ errorInfo, isChunkError });

    // If a lazy module failed after a server/build update, automatically trigger a single
    // guarded refresh (at most once per 15s) so stale Vite module caches recover cleanly.
    if (isChunkError && typeof window !== 'undefined') {
      try {
        const lastReload = Number(sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY) || '0');
        const now = Date.now();
        if (!lastReload || now - lastReload > 15000) {
          sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, String(now));
          window.location.reload();
        }
      } catch {
        // Ignore storage errors in sandboxed frames
      }
    }
  }

  private handleReset = () => {
    if (this.state.isChunkError && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    this.setState({ hasError: false, error: null, errorInfo: null, isChunkError: false });
    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return (
        <div className="p-6 my-4 rounded-2xl bg-surface border border-[#F25F5C] text-ink elev-2 animate-in fade-in duration-200">
          <div className="flex items-start gap-4">
            <div className="p-3 rounded-xl bg-[#F25F5C] border border-[#B91C1C] text-white shrink-0">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-base font-black text-ink font-display">
                {this.state.isChunkError
                  ? 'Module Refresh Needed'
                  : this.props.fallbackTitle || 'Component Rendering Recovered'}
              </h3>
              <p className="text-xs text-ink-soft mt-1 leading-relaxed font-medium">
                {this.state.isChunkError
                  ? 'A newer version of this workspace module is available after a server update. Refreshing reloads the updated bundle without losing your saved progress.'
                  : this.props.fallbackMessage ||
                    'An unexpected issue occurred while rendering this module. You can reload this component without losing your global progress.'}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="min-h-[44px] flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 border border-rose-800 text-white text-xs font-bold elev-1 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{this.state.isChunkError ? 'Refresh App Bundle' : 'Reload Component'}</span>
                </button>

                {!this.state.isChunkError && typeof window !== 'undefined' && (
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="min-h-[44px] flex items-center gap-1.5 px-3 py-2 rounded-xl bg-subtle hover:bg-tint dark:hover:bg-hover text-ink text-xs font-semibold border border-line transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Full Reload</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                  className="min-h-[44px] flex items-center gap-1 px-3 py-2 rounded-xl bg-surface text-ink-soft text-xs font-semibold border border-line hover:bg-subtle transition-colors cursor-pointer"
                >
                  <span>{this.state.showDetails ? 'Hide Error Details' : 'View Error Details'}</span>
                  {this.state.showDetails ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>

              {this.state.showDetails && this.state.error && (
                <div className="mt-4 p-3 rounded-xl bg-subtle text-ink font-mono text-caption overflow-x-auto max-h-48 border border-line">
                  <div className="font-bold text-rose-500 dark:text-rose-400">{this.state.error.toString()}</div>
                  {this.state.errorInfo?.componentStack && (
                    <pre className="mt-2 text-ink-muted text-caption whitespace-pre-wrap">
                      {this.state.errorInfo.componentStack}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

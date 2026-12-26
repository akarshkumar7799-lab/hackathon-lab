import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected interface error occurred.' };
  }

  componentDidCatch(error: Error): void {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050811] text-[#e6ecf8] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#0b1120] border border-white/10 rounded-2xl p-8">
            <h1 className="font-display text-2xl font-bold text-white mb-2">Something went wrong</h1>
            <p className="text-sm text-[#8b9bb8] mb-6 leading-relaxed break-words">{this.state.message}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#3b82f6] hover:bg-[#2563eb] text-white text-sm font-semibold transition-colors"
            >
              Reload CODE ARENA
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

"use client";

import { Component, ReactNode } from "react";
import { AlertTriangle, RefreshCw, Home, Bug } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Custom fallback component */
  fallback?: ReactNode;
  /** Error message to show (overrides default) */
  message?: string;
  /** Whether to show a compact error UI */
  compact?: boolean;
  /** Callback when error occurs */
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

/**
 * Error Boundary component to catch and display errors gracefully
 * Prevents the entire app from crashing due to component errors
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    this.setState({ errorInfo });
    
    // Log to console in development
    console.error("ErrorBoundary caught an error:", error, errorInfo);
    
    // Call custom error handler if provided
    this.props.onError?.(error, errorInfo);
    
    // TODO: Send to error tracking service (e.g., Sentry)
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null, errorInfo: null });
  };

  handleGoHome = () => {
    window.location.href = "/";
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      if (this.props.compact) {
        return (
          <CompactErrorFallback 
            message={this.props.message}
            onRetry={this.handleRetry}
          />
        );
      }

      return (
        <FullPageErrorFallback
          error={this.state.error}
          message={this.props.message}
          onRetry={this.handleRetry}
          onGoHome={this.handleGoHome}
        />
      );
    }

    return this.props.children;
  }
}

/**
 * Compact error fallback for inline components
 */
function CompactErrorFallback({
  message,
  onRetry,
}: {
  message?: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex items-center justify-center p-6 rounded-xl border border-destructive/30 bg-destructive/5">
      <div className="flex items-center gap-3">
        <AlertTriangle className="h-5 w-5 text-destructive" />
        <span className="text-sm text-destructive">
          {message || "Something went wrong"}
        </span>
        <Button variant="ghost" size="sm" onClick={onRetry} className="ml-2">
          <RefreshCw className="h-4 w-4 mr-1" />
          Retry
        </Button>
      </div>
    </div>
  );
}

/**
 * Full page error fallback with detailed info
 */
function FullPageErrorFallback({
  error,
  message,
  onRetry,
  onGoHome,
}: {
  error: Error | null;
  message?: string;
  onRetry: () => void;
  onGoHome: () => void;
}) {
  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="min-h-[400px] flex items-center justify-center p-6">
      <div className="max-w-md w-full text-center">
        {/* Icon */}
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-destructive/10 border border-destructive/30 mb-6">
          <AlertTriangle className="h-10 w-10 text-destructive" />
        </div>

        {/* Message */}
        <h2 className="text-xl font-semibold text-foreground mb-2">
          {message || "Oops! Something went wrong"}
        </h2>
        <p className="text-muted-foreground mb-6">
          We encountered an unexpected error. Don&apos;t worry, your data is safe.
          Try refreshing or go back to the home page.
        </p>

        {/* Actions */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <Button onClick={onRetry} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            Try Again
          </Button>
          <Button variant="outline" onClick={onGoHome} className="gap-2">
            <Home className="h-4 w-4" />
            Go Home
          </Button>
        </div>

        {/* Error details (dev only) */}
        {isDev && error && (
          <details className="text-left mt-6">
            <summary className="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer hover:text-foreground">
              <Bug className="h-4 w-4" />
              Error Details (Dev Only)
            </summary>
            <div className="mt-3 p-4 rounded-lg bg-muted/50 border text-xs font-mono overflow-auto max-h-48">
              <p className="text-destructive font-semibold mb-2">{error.name}: {error.message}</p>
              <pre className="text-muted-foreground whitespace-pre-wrap">
                {error.stack}
              </pre>
            </div>
          </details>
        )}
      </div>
    </div>
  );
}

/**
 * Hook-style error boundary wrapper for functional components
 */
export function withErrorBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  errorBoundaryProps?: Omit<ErrorBoundaryProps, "children">
) {
  return function WithErrorBoundary(props: P) {
    return (
      <ErrorBoundary {...errorBoundaryProps}>
        <WrappedComponent {...props} />
      </ErrorBoundary>
    );
  };
}


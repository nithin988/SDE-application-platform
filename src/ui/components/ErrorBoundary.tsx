import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface Props { children: ReactNode }
interface State { error: Error | null }

/** Last line of defence: a render error shows a recoverable message instead of a blank page. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  override componentDidCatch(error: Error, info: ErrorInfo) { console.error("UI error", error, info.componentStack); }
  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="errorbox panel" role="alert">
        <h2>Something went wrong</h2>
        <p className="sub">{this.state.error.message}</p>
        <button className="btn primary" onClick={() => { this.setState({ error: null }); location.hash = "#/openings"; }}>Back to openings</button>
      </div>
    );
  }
}

import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  failed: boolean;
}

/** Keeps an unexpected render error from leaving a blank screen or leaking details. */
export default class ErrorBoundary extends Component<Props, State> {
  declare props: Readonly<Props>;
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Deliberately do not dump component props: they can contain private vault content.
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="boot-screen" role="alert">
          <div className="boot-mark" aria-hidden="true">
            <svg viewBox="0 0 64 64" width="44" height="44" fill="none">
              <path
                d="M32 48c-8.4-5.9-14.7-11.4-14.7-18 0-4.8 3.5-8.2 8-8.2 2.8 0 5.2 1.4 6.7 3.6 1.5-2.2 3.9-3.6 6.7-3.6 4.5 0 8 3.4 8 8.2 0 6.6-6.3 12.1-14.7 18Z"
                fill="#E7A08E"
              />
            </svg>
          </div>
          <p className="boot-label">Something interrupted the vault.</p>
          <button type="button" className="lock-retry" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

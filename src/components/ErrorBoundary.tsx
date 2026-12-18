import { Component, type ErrorInfo, type ReactNode } from "react";
import { en } from "../i18n/en";
import { Button } from "./Button";
import { Icon } from "./Icon";

type ErrorBoundaryProps = { children: ReactNode };
type ErrorBoundaryState = { error: Error | null };

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Postfarm runtime error", error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="library-page">
        <div className="library-state library-state-error" role="alert">
          <Icon name="warning" size={28} />
          <h2>{en.errors.title}</h2>
          <p>{en.errors.body}</p>
          <Button
            variant="primary"
            icon="undo"
            onClick={() => window.location.reload()}
          >
            {en.errors.reload}
          </Button>
          <Button
            variant="secondary"
            icon="arrowBack"
            onClick={() => {
              window.location.hash = "#/";
              window.location.reload();
            }}
          >
            {en.errors.goLibrary}
          </Button>
        </div>
      </div>
    );
  }
}

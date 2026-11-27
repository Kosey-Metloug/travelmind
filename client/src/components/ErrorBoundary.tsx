import { Component, type ErrorInfo, type ReactNode } from "react";
import { copy } from "../i18n";
import { Button } from "./ui/Button";

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Unhandled UI error", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="container-page flex min-h-[60vh] flex-col items-center justify-center py-20 text-center">
          <p className="text-[0.6875rem] font-extrabold tracking-[0.2em] text-brand uppercase">
            {copy.common.errorTitle}
          </p>
          <h1 className="mt-3 text-3xl font-semibold">{copy.common.errorTitle}</h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">{copy.common.errorBody}</p>
          <Button className="mt-6" onClick={() => window.location.reload()}>
            {copy.common.retry}
          </Button>
        </div>
      );
    }
    return this.props.children;
  }
}

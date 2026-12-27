import { Component, type ErrorInfo, type ReactNode } from "react";
import { Layout } from "./components/Layout";
import { WorkspaceProvider } from "./state/WorkspaceContext";

interface BoundaryState {
  message: string | null;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { message: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.message) {
      return (
        <p role="alert" className="p-8">
          Something went wrong: {this.state.message}
        </p>
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <AppErrorBoundary>
      <WorkspaceProvider>
        <Layout />
      </WorkspaceProvider>
    </AppErrorBoundary>
  );
}

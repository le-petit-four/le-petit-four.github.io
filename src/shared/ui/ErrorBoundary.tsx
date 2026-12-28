import { Component, type ReactNode } from 'react';

/**
 * Shows `fallback` in place of a part of the page that threw while
 * rendering, so one damaged document cannot leave a blank page. The fallback
 * must not depend on what failed.
 */
export class ErrorBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

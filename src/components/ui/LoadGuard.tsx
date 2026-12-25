import React from 'react'
import ErrorState from './ErrorState'

interface LoadGuardProps {
  /** What is missing, as the start of a sentence: "This page". */
  what: string
  /** Where the visitor is. Going somewhere else clears the message. */
  at?: string
  children: React.ReactNode
}

/**
 * Keeps the rest of the site up when one part of it can't load. Every update to
 * the site renames its files, so a tab opened before the update asks for files
 * that are gone. Without this the whole screen goes blank.
 */
class LoadGuard extends React.Component<LoadGuardProps, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidUpdate(before: LoadGuardProps) {
    if (this.state.failed && before.at !== this.props.at) this.setState({ failed: false })
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="wrap load-trouble">
        <ErrorState
          message={`${this.props.what} didn’t load. The site may have been updated since you opened it.`}
          onRetry={() => window.location.reload()}
        />
      </div>
    )
  }
}

export default LoadGuard

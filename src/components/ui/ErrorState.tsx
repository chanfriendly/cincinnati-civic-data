import React from 'react'

interface ErrorStateProps {
  message?: string
  onRetry?: () => void
}

/** Says what didn't load and offers another try. */
const ErrorState: React.FC<ErrorStateProps> = ({
  message = 'The City’s data service isn’t answering right now.',
  onRetry,
}) => (
  <div className="trouble" role="alert">
    <p>{message}</p>
    {onRetry && <button type="button" className="btn" onClick={onRetry}>Try again</button>}
  </div>
)

export default ErrorState

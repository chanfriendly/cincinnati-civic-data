import React from 'react'

/** Quiet bars where text is about to appear. They don't pulse: most data arrives in under a second. */
const LoadingSkeleton: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <div className="waiting" role="status" aria-label="Getting the data">
    {Array.from({ length: lines }, (_, i) => <span key={i} style={{ width: `${[100, 84, 92][i % 3]}%` }} />)}
  </div>
)

export default LoadingSkeleton

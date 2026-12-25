import React from 'react'
import LoadingSkeleton from './LoadingSkeleton'
import ErrorState from './ErrorState'
import DataAttribution from './DataAttribution'

interface DataCardProps {
  /** Sentence case, like every heading. */
  title: string
  children: React.ReactNode
  attribution?: {
    datasetName: string
    lastUpdated: string | null
    uid?: string
    url?: string
  }
  loading?: boolean
  error?: string | null
  onRetry?: () => void
}

/** A titled block of data that shows its own waiting and failure states, with its source underneath. */
const DataCard: React.FC<DataCardProps> = ({ title, children, attribution, loading = false, error = null, onRetry }) => (
  <section className="card">
    <h3 className="card-title">{title}</h3>
    {loading ? <LoadingSkeleton lines={3} /> : error ? <ErrorState message={error} onRetry={onRetry} /> : children}
    {attribution && <DataAttribution {...attribution} />}
  </section>
)

export default DataCard

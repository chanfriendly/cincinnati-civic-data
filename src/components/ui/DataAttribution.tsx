import React from 'react'
import { formatDate } from '../../utils/api'

interface DataAttributionProps {
  datasetName?: string   // primary prop
  source?: string        // the same thing under another name
  /** The date this site's copy was made (a build script's asOf), not the date the source published. */
  lastUpdated?: string | null
  uid?: string
  url?: string           // for sources outside the City's data portal (CAGIS, FEMA, Census…)
}

/** "Source: …, copied December 24, 2026" under a card or section. */
const DataAttribution: React.FC<DataAttributionProps> = ({ datasetName, source, lastUpdated, uid, url }) => {
  const date = lastUpdated ? formatDate(lastUpdated) : null
  // /d/<uid> opens the dataset's page; /resource/<uid> is the raw JSON API.
  const href = url ?? (uid ? `https://data.cincinnati-oh.gov/d/${uid}` : 'https://data.cincinnati-oh.gov')
  return (
    <p className="source-line">
      Source:{' '}
      <a className="link" href={href} target="_blank" rel="noopener noreferrer">
        {datasetName ?? source ?? 'City of Cincinnati open data'}
      </a>
      {date && `, copied ${date}`}
    </p>
  )
}

export default DataAttribution

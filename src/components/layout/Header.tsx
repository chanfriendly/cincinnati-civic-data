/** The bar at the top of every page: four places to go, search, and your meeting sheet. */

import { useEffect, useRef, useState } from 'react';
import { SPANISH_ENABLED, useLanguage } from '../../context/LanguageContext';
import { useSheet } from '../../sheet/store';
import type { PageId } from '../../utils/route';
import SearchBox from '../v2/SearchBox';

const Seal = () => (
  <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
    <circle cx="17" cy="17" r="16" fill="none" stroke="#1a1410" strokeWidth="1" />
    {/* Ohio River: two flowing curves */}
    <path d="M 4 22 Q 9 14, 14 18 T 22 16 T 30 20" fill="none" stroke="#2f5d62" strokeWidth="1.4" />
    <path d="M 4 25 Q 12 22, 17 24 T 30 23" fill="none" stroke="#2f5d62" strokeWidth="1.4" opacity="0.55" />
    {/* Cincinnati's hills */}
    <path d="M 7 22 L 11 15 L 14 19 L 18 12 L 22 17 L 26 13 L 28 18" fill="none" stroke="#5a7a3e" strokeWidth="1.2" />
  </svg>
);

const PLACES: Array<{ to: string; label: string; pages: PageId[] }> = [
  { to: '#address', label: 'Address', pages: ['address'] },
  { to: '#neighborhoods', label: 'Neighborhoods', pages: ['neighborhoods'] },
  { to: '#topics', label: 'City', pages: ['topics', 'story', 'displacement', 'lead', 'police', 'accessibility', 'tax', 'climate', 'citywide'] },
  { to: '#about', label: 'About', pages: ['about'] },
];

function SearchDialog({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog
      ref={box} className="search-dialog" aria-label="Search" onClose={onClose}
      // One press of Escape closes it. Left alone, the first would hide the results and the second clear the box.
      onKeyDownCapture={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); box.current?.close(); } }}
      onClick={(e) => { if (e.target === box.current) box.current?.close(); }}
    >
      <SearchBox autoFocus onDone={() => box.current?.close()} />
      <button type="button" className="link search-dialog-close" onClick={() => box.current?.close()}>Close search</button>
    </dialog>
  );
}

export default function Header({ page }: { page: PageId }) {
  const { language, setLanguage } = useLanguage();
  const [searching, setSearching] = useState(false);
  const picked = useSheet().items.length;
  const sheet = picked > 0 && page !== 'sheet';
  const search = page !== 'home'; // the front page has its own box

  return (
    <header className={`site-header no-print${sheet ? ' has-sheet' : ''}`}>
      <div className="site-bar">
        <a href="#home" className="wordmark" aria-label="Cincinnati Civic Data, front page">
          <Seal />
          <span>Cincinnati <i>Civic Data</i></span>
        </a>

        <nav className="site-nav" aria-label="Main">
          {PLACES.map((p) => (
            <a key={p.to} href={p.to} aria-current={p.pages.includes(page) ? 'page' : undefined}>{p.label}</a>
          ))}
        </nav>

        {(SPANISH_ENABLED || sheet || search) && <div className="site-tools">
          {SPANISH_ENABLED && (
            <button type="button" className="btn" lang={language === 'en' ? 'es' : 'en'} onClick={() => setLanguage(language === 'en' ? 'es' : 'en')}>
              {language === 'en' ? 'Español' : 'English'}
            </button>
          )}
          {sheet && (
            <a className="btn" href="#sheet">Meeting sheet<span className="tool-count tnum">{picked}</span></a>
          )}
          {search && (
            <button type="button" className="btn" onClick={() => setSearching(true)}>Search</button>
          )}
        </div>}
      </div>
      {searching && <SearchDialog onClose={() => setSearching(false)} />}
    </header>
  );
}

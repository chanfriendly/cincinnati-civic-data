/** The search box: a combobox over neighborhoods, topics and addresses (search/search.ts). */

import { useEffect, useId, useRef, useState } from 'react';
import { handOverAddress, search, type Result } from '../../search/search';
import { go } from '../../utils/route';
import { useWide } from '../../utils/useWide';

interface Props {
  autoFocus?: boolean;
  placeholder?: string;
  /** Called once a result is chosen, so a dialog can close itself. */
  onDone?: () => void;
}

export default function SearchBox({ autoFocus, placeholder, onDone }: Props) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const roomy = useWide(1400);
  const results = search(text);
  const showing = open && text.trim().length > 0;

  useEffect(() => { if (autoFocus) input.current?.focus(); }, [autoFocus]);
  useEffect(() => {
    list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (r: Result | undefined) => {
    if (!r) return;
    if (r.address) handOverAddress(r.address);
    setText('');
    setOpen(false);
    setActive(-1);
    input.current?.blur();
    onDone?.();
    go(r.to);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setOpen(true);
      if (results.length) setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % results.length : (a <= 0 ? results.length : a) - 1));
    } else if (e.key === 'Escape' && showing) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <form
      className="search" role="search"
      onSubmit={(e) => { e.preventDefault(); choose(results[active] ?? results[0]); if (!results.length) setOpen(true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <div className="search-box">
        <input
          ref={input} type="search" role="combobox" aria-label="Search by address, neighborhood or topic"
          aria-expanded={showing} aria-controls={`${id}-list`} aria-autocomplete="list"
          aria-activedescendant={active >= 0 && showing ? `${id}-${active}` : undefined}
          placeholder={placeholder ?? (roomy ? 'An address, a neighborhood or a topic' : 'Address, place or topic')} value={text} autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
          onChange={(e) => { setText(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
        />
        <button type="submit" className="search-go">Search</button>
      </div>
      {showing && (results.length > 0 ? (
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Results" className="search-list">
          {results.map((r, i) => (
            // The click is handled before the input loses focus.
            <li key={r.id} id={`${id}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => e.preventDefault()} onClick={() => choose(r)}>
              <b>{r.title}</b><span>{r.note}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div id={`${id}-list`} className="search-list search-none">
          Nothing matches “{text.trim()}”. Try a neighborhood, a word like rent or police, or a street address with its number.
        </div>
      ))}
      <span role="status" className="sr-only">
        {showing ? (results.length ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'No results') : ''}
      </span>
    </form>
  );
}

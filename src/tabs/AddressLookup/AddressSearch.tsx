/** The box for one street address: type, and pick from what the address finder knows. */

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { takeAddress } from '../../search/search';
import { addressKey, matchesAddress } from '../../utils/address';
import { canLookUp, findAddress, plainlyMeant, type Found, type Place } from './geocode';

interface Props {
  label: string;
  /** A line under the box, before anything goes wrong. */
  help?: React.ReactNode;
  /** Also takes addresses typed into the site's main search box. Only the Address page does. */
  fromMain?: boolean;
  onFound: (place: Place) => void;
}

const FAILED = 'The address finder isn’t answering right now. Try again in a minute.';

/** What to say when nothing fits, when only the street does, or when "Look up" can't tell which one is meant. */
function whatIsMissing(typed: string, { places, street }: Found, pressed: boolean): string | null {
  const number = typed.trim().match(/^\d+/)?.[0];
  const key = addressKey(typed);
  if (street && key && !matchesAddress(`${key.num} ${street}`, key)) {
    return `The closest street we could find is ${street}, and it has no number ${key.num}. Check the spelling and the number.`;
  }
  if (street && number) return `The address finder has no number ${number} on ${street}. Check the number, or try the building next door: most answers will be the same.`;
  if (street) return `Add the house number, like 801 ${street}.`;
  if (places.length) return !pressed ? null : places.length > 1 ? 'More than one address fits. Choose yours.' : 'This is the closest we could find. Is it yours?';
  return `Nothing in Hamilton County matches “${typed.trim()}”. Type the house number, then the street: 801 Plum St.`;
}

export default function AddressSearch({ label, help, fromMain = false, onFound }: Props) {
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  /** "Look up" was pressed, or the address came from the main search box, and it wasn't clear which one was meant. */
  const [pressed, setPressed] = useState(false);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const request = useRef<AbortController>();
  const tell = useRef(onFound);
  tell.current = onFound;

  const choose = useCallback((place: Place) => {
    setText('');
    setFound(null);
    setOpen(false);
    setActive(-1);
    tell.current(place);
  }, []);

  /** `settle`: go straight to the address if only one fits. */
  const ask = useCallback(async (typed: string, settle: boolean) => {
    clearTimeout(timer.current);
    request.current?.abort();
    const mine = new AbortController();
    request.current = mine;
    try {
      const answer = await findAddress(typed, mine.signal);
      const place = settle ? plainlyMeant(answer.places, typed) : null;
      if (place) return choose(place);
      setFound(answer);
      setPressed(settle);
      setFailed(false);
      setActive(-1);
      setOpen(true);
      if (settle) input.current?.focus();
    } catch {
      if (mine.signal.aborted) return;
      setFound(null);
      setFailed(true);
      setOpen(true);
    }
  }, [choose]);

  // An address typed into the site's main search box, on the front door or in the header.
  useEffect(() => {
    if (!fromMain) return;
    const take = () => {
      const typed = canLookUp ? takeAddress() : null;
      if (!typed) return;
      setText(typed);
      void ask(typed, true);
    };
    // A tick later: in development React mounts everything twice, and the first
    // mount would take the address and then have its request cancelled.
    const soon = setTimeout(take);
    window.addEventListener('civic:address', take);
    return () => { clearTimeout(soon); window.removeEventListener('civic:address', take); };
  }, [ask, fromMain]);

  useEffect(() => () => { clearTimeout(timer.current); request.current?.abort(); }, []);

  if (!canLookUp) return <p className="trouble">Address lookup is switched off on this copy of the site.</p>;

  const places = found?.places ?? [];
  const enough = text.trim().length > 2;
  const showing = open && enough && (failed || found !== null);
  const trouble = failed ? FAILED : found && whatIsMissing(text, found, pressed);

  const change = (value: string) => {
    setText(value);
    setPressed(false);
    setOpen(true);
    setActive(-1);
    clearTimeout(timer.current);
    if (value.trim().length > 2) timer.current = setTimeout(() => void ask(value, false), 300);
    else { request.current?.abort(); setFound(null); setFailed(false); }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && places.length) {
      e.preventDefault();
      setOpen(true);
      setActive((a) => (e.key === 'ArrowDown' ? (a + 1) % places.length : (a <= 0 ? places.length : a) - 1));
    } else if (e.key === 'Escape' && showing) {
      e.preventDefault();
      setOpen(false);
      setActive(-1);
    }
  };

  return (
    <form
      className="search addr-search" role="search"
      onSubmit={(e) => { e.preventDefault(); if (places[active]) choose(places[active]); else if (enough) void ask(text, true); }}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <label htmlFor={`${id}-box`} className="picker-place">{label}</label>
      <div className="search-over">
      <div className="search-box">
        <input
          ref={input} id={`${id}-box`} type="text" role="combobox" inputMode="text" value={text} placeholder="801 Plum St"
          aria-expanded={showing} aria-controls={`${id}-list`} aria-autocomplete="list" aria-describedby={help ? `${id}-help` : undefined}
          aria-activedescendant={active >= 0 && showing ? `${id}-${active}` : undefined}
          autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
          onChange={(e) => change(e.target.value)} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
        />
        <button type="submit" className="search-go">Look up</button>
      </div>
      {showing && (
        <div className="search-list">
          {trouble && <p className="search-none">{trouble}</p>}
          <ul id={`${id}-list`} role="listbox" aria-label="Addresses that fit">
            {places.map((p, i) => (
              // The click is handled before the input loses focus.
              <li key={`${p.street}${p.town}`} id={`${id}-${i}`} role="option" aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()} onClick={() => choose(p)}>
                <b>{p.street}</b><span>{p.town}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      </div>
      <span role="status" className="sr-only">
        {showing && [trouble, places.length > 0 && `${places.length} ${places.length === 1 ? 'address fits' : 'addresses fit'}`].filter(Boolean).join(' ')}
      </span>
      {help && <div id={`${id}-help`} className="addr-help">{help}</div>}
    </form>
  );
}

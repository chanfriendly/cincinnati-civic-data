/** A panel over the page: the browser's own dialog, so Escape, focus and screen readers just work. */

import { useEffect, useRef } from 'react';

interface Props {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Render it to open it; it calls onClose however it is closed. */
export default function Panel({ title, onClose, children }: Props) {
  const box = useRef<HTMLDialogElement>(null);
  const close = () => box.current?.close();

  useEffect(() => {
    if (!box.current?.open) box.current?.showModal();
  }, []);

  return (
    <dialog
      ref={box} className="panel" aria-labelledby="panel-title" onClose={onClose}
      onClick={(e) => {
        // The dark area around it, or a link to another page: get out of the way.
        if (e.target === box.current || (e.target as Element).closest('a[href^="#"]')) close();
      }}
    >
      <div className="panel-top">
        <h2 id="panel-title">{title}</h2>
        <button type="button" className="btn panel-close" onClick={close}>Close</button>
      </div>
      {children}
    </dialog>
  );
}

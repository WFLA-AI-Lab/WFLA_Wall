import { useLayoutEffect, useRef, useState } from 'react';
import './splash.css';

const key = 'wfla.splash.seen';

function firstVisit() {
  if (location.hash || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
  try { return sessionStorage.getItem(key) !== '1'; }
  catch { return true; }
}

export default function Splash() {
  const [visible, setVisible] = useState(firstVisit);
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!visible || !dialog) return;
    dialog.showModal();
    try { sessionStorage.setItem(key, '1'); } catch { /* Storage disabled */ }
    const timeout = window.setTimeout(() => setVisible(false), 2450);
    return () => { clearTimeout(timeout); dialog.close(); };
  }, [visible]);

  if (!visible) return null;
  return <dialog ref={ref} className="wfla-splash" aria-label="World Foreign Language Academy"
    onCancel={() => setVisible(false)}
    onAnimationEnd={event => { if (event.target === event.currentTarget) setVisible(false); }}>
    <div className="wfla-splash-content" aria-hidden="true">
      <div className="wfla-name">
        {['World', 'Foreign', 'Language', 'Academy'].map(word =>
          <span key={word} className="wfla-word" style={{ '--rest': word.length + 'em' } as React.CSSProperties}>
            <b>{word[0]}</b><span>{word.slice(1)}</span>
          </span>
        )}
      </div>
      <p>WFLA COMMUNITY</p>
    </div>
    <button type="button" onClick={() => setVisible(false)}>跳过</button>
  </dialog>;
}

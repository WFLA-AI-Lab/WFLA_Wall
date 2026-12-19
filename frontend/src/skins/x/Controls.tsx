import { useEffect, useRef, useState, type ReactNode } from 'react';

export type IconName =
  | 'home'
  | 'notice'
  | 'community'
  | 'user'
  | 'search'
  | 'settings'
  | 'bell'
  | 'bookmark'
  | 'reply'
  | 'heart'
  | 'more'
  | 'back'
  | 'send'
  | 'group'
  | 'edit'
  | 'shield'
  | 'logout'
  | 'trash'
  | 'grid'
  | 'clock'
  | 'fire'
  | 'arrow'
  | 'views'
  | 'pin'
  | 'plus'
  | 'hash'
  | 'mail'
  | 'coffee'
  | 'book';

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    grid: <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />,
    plus: <path d="M4 12h16M12 4v16" />,
    pin: <path d="m15 3 6 6-3 1-4 5v4l-9-9h4l5-4zM4 20l6-6" />,
    hash: <path d="m10 3-4 18M18 3l-4 18M4 9h17M3 15h17" />,
    mail: (
      <>
        <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
        <path d="m3 7 9 6 9-6" />
      </>
    ),
    coffee: <path d="M3 9h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 10h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2" />,
    book: <path d="M12 6Q8 3 2.5 4.5v15Q8 18 12 21q4-3 9.5-1.5v-15Q16 3 12 6v15" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l4 2" />
      </>
    ),
    fire: <path d="M12 22C-1 20 6 9 7 8q0 4 2 4 4-4 2-10c13 9 9 20 1 20Z" />,
    arrow: <path d="M3 12h18m-7-7 7 7-7 7" />,
    views: <path d="M4 20v-6m5 6V4m5 16V9m5 11V6" />,
    home: (
      <>
        <path d="M3 10.8 12 3l9 7.8" />
        <path d="M5.5 9.7V21h13V9.7M9 21v-6h6v6" />
      </>
    ),
    notice: (
      <>
        <path d="M4 13V9l13-5v14L4 13Z" />
        <path d="m7 14 1.5 6h3L10 13M20 8v6" />
      </>
    ),
    community: (
      <>
        <circle cx="9" cy="8" r="3" />
        <circle cx="17" cy="9" r="2.5" />
        <path d="M3.5 20a5.5 5.5 0 0 1 11 0M14 15a4.5 4.5 0 0 1 6.5 4" />
      </>
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="4" />
        <path d="M4.5 21a7.5 7.5 0 0 1 15 0" />
      </>
    ),
    search: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-4-4" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06a1.7 1.7 0 0 0-1.88-.34 1.7 1.7 0 0 0-1.03 1.55V21h-4v-.08A1.7 1.7 0 0 0 8.95 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.58 15 1.7 1.7 0 0 0 3.03 14H3v-4h.03A1.7 1.7 0 0 0 4.6 8.95a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 8.97 4.6 1.7 1.7 0 0 0 10 3.03V3h4v.03a1.7 1.7 0 0 0 1.05 1.57 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06a1.7 1.7 0 0 0-.34 1.88A1.7 1.7 0 0 0 20.97 10H21v4h-.03A1.7 1.7 0 0 0 19.4 15Z" />
      </>
    ),
    bell: (
      <>
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
        <path d="M10 21h4" />
      </>
    ),
    bookmark: <path d="M6 3h12v18l-6-4-6 4V3Z" />,
    reply: (
      <>
        <path d="M21 15a4 4 0 0 1-4 4H8l-5 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z" />
      </>
    ),
    heart: (
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
    ),
    more: (
      <>
        <circle cx="5" cy="12" r="1" />
        <circle cx="12" cy="12" r="1" />
        <circle cx="19" cy="12" r="1" />
      </>
    ),
    back: (
      <>
        <path d="m15 18-6-6 6-6" />
      </>
    ),
    send: (
      <>
        <path d="m22 2-7 20-4-9-9-4 20-7Z" />
        <path d="M22 2 11 13" />
      </>
    ),
    group: (
      <>
        <path d="M4 5h16v14H4z" />
        <path d="M8 9h8M8 13h5" />
      </>
    ),
    edit: (
      <>
        <path d="M12 20h9" />
        <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" />
      </>
    ),
    shield: (
      <>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
        <path d="m9 12 2 2 4-5" />
      </>
    ),
    logout: (
      <>
        <path d="M10 4H4v16h6M14 8l4 4-4 4M18 12H8" />
      </>
    ),
    trash: (
      <>
        <path d="M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6" />
      </>
    )
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

function initials(value?: string) {
  const name = value?.trim() || 'W';
  return name.length > 2 ? name.slice(-2) : name;
}

export function Avatar({ name, src, size = 44 }: { name?: string; src?: string | null; size?: number }) {
  return (
    <span
      className="x-avatar"
      data-tint={(name?.charCodeAt(0) || 0) % 5}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {src ? <img src={src} alt="" /> : initials(name)}
    </span>
  );
}

export function Empty({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <div className="x-empty">
      <span>
        <Icon name={icon} size={28} />
      </span>
      <h2>{title}</h2>
      {body && <p>{body}</p>}
    </div>
  );
}

export function Modal({
  title,
  close,
  busy,
  children
}: {
  title: string;
  close: () => void;
  busy?: boolean;
  children: ReactNode;
}) {
  const element = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = element.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="wall-dialog"
      ref={element}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <button className="close-dialog" type="button" aria-label="关闭" disabled={busy} onClick={close}>
        ×
      </button>
      {children}
    </dialog>
  );
}

export function Action({
  run,
  label,
  pressed,
  children
}: {
  run: () => Promise<void>;
  label: string;
  pressed?: boolean;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      aria-busy={busy}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await run();
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
    </button>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';

export interface ShortLink {
  href: string;
  label: string;
}

export interface StatusMessage {
  type: 'success' | 'error';
  message: string;
  link?: ShortLink;
  next?: {
    to: string;
    label: string;
  };
}

function ShortLinkActions({ link }: { link: ShortLink }) {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copyShortLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${link.href}`);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <div className="alert-link">
      <a className="short-link" href={link.href} target="_blank" rel="noreferrer">
        {link.label}
      </a>
      <button type="button" className="copy-button" onClick={() => void copyShortLink()}>
        {copyState === 'copied' ? 'Copied!' : copyState === 'failed' ? 'Copy failed' : 'Copy'}
      </button>
    </div>
  );
}

export function StatusAlert({ status }: { status: StatusMessage | null }) {
  if (!status) {
    return null;
  }

  return (
    <div
      className={`alert alert-${status.type}`}
      role={status.type === 'error' ? 'alert' : 'status'}
    >
      <span>{status.message}</span>
      {status.link ? <ShortLinkActions key={status.link.href} link={status.link} /> : null}
      {status.next ? (
        <Link className="alert-action" to={status.next.to}>
          {status.next.label}
        </Link>
      ) : null}
    </div>
  );
}

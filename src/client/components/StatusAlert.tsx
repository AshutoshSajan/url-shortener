export interface StatusMessage {
  type: 'success' | 'error';
  message: string;
  link?: {
    href: string;
    label: string;
  };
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
      {status.message}
      {status.link ? (
        <>
          {' · '}
          <a href={status.link.href}>{status.link.label}</a>
        </>
      ) : null}
    </div>
  );
}

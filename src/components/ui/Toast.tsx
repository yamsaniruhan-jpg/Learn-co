import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

type Notice = { message: string; kind: 'success' | 'error' | 'info' };
const noticeEvent = 'learnco:notification';
export function notify(message: string, kind: Notice['kind'] = 'success') {
  window.dispatchEvent(new CustomEvent<Notice>(noticeEvent, { detail: { message, kind } }));
}

export function Toast() {
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    const show = (e: Event) => setNotice((e as CustomEvent<Notice>).detail);
    window.addEventListener(noticeEvent, show);
    return () => window.removeEventListener(noticeEvent, show);
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), notice.kind === 'error' ? 6500 : 3500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  if (!notice) return null;
  const Icon = { info: Info, success: CheckCircle2, error: AlertCircle }[notice.kind];
  return (
    <div
      role={notice.kind === 'error' ? 'alert' : 'status'}
      aria-live={notice.kind === 'error' ? 'assertive' : 'polite'}
      aria-atomic="true"
      className="panel elev-3 fixed z-[110] left-1/2 -translate-x-1/2 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] md:bottom-6 flex items-center gap-3 py-2 pr-2 pl-4 text-sm font-semibold rounded-xl w-max max-w-[90vw] animate-in"
    >
      <Icon size={20} className={notice.kind === 'error' ? 'text-danger' : notice.kind === 'info' ? 'text-brand-text' : 'text-positive'}/>
      <span>{notice.message}</span>
      <button type="button" className="icon-button" onClick={() => setNotice(null)} aria-label="Dismiss notification"><X size={16}/></button>
    </div>
  );
}

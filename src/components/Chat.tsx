import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Clock, MapPin, MapPinOff, PhoneOff, Send, Volume2 } from 'lucide-react';
import type { Message } from '../lib/backend/types';
import type { OutboxItem } from '../lib/outbox';
import { quickText, renderMessage } from '../lib/messages';
import { clock } from '../lib/format';

type Viewer = 'parent' | 'finder' | 'helper';

type Props = {
  messages: Message[];
  pending?: OutboxItem[];
  viewer: Viewer;
  viewerHelperId?: string;
  quick?: readonly string[];
  onSend: (body: string) => void;
  showNoPhones?: boolean;
  disabled?: boolean;
  /** extra content above the input (e.g. escalation) */
  title?: string;
  compact?: boolean;
};

/** Number-less chat: bubbles, quick replies, aria-live for incoming messages. */
export function Chat({ messages, pending = [], viewer, viewerHelperId, quick = [], onSend, showNoPhones = true, disabled, title, compact }: Props) {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages.length, pending.length]);

  const own = (m: Message) => m.sender === viewer && (viewer !== 'helper' || m.helper_id === viewerHelperId);
  const senderLabel = (m: Message) => (own(m) ? t('incident.you') : t(`incident.sender_${m.sender}`));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    onSend(v);
    setText('');
  };

  return (
    <section aria-label={title ?? t('finder.chatTitle')} className="flex flex-col rounded-[20px] border border-line/60 bg-surface shadow-soft">
      {(title || showNoPhones) && (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          {title && <h2 className="text-[18px]">{title}</h2>}
          {showNoPhones && (
            <span className="flex flex-wrap gap-1.5" data-testid="chat-privacy">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[13px] font-semibold text-primary-ink">
                <PhoneOff className="size-3.5 shrink-0" aria-hidden="true" />
                {t('finder.noPhones')}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[13px] font-semibold text-primary-ink">
                <MapPinOff className="size-3.5 shrink-0" aria-hidden="true" />
                {t('finder.noAddress')}
              </span>
            </span>
          )}
        </header>
      )}
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label={t('incident.liveRegion')}
        className={`space-y-2.5 overflow-y-auto px-3 py-3 ${compact ? 'max-h-72' : 'max-h-[46dvh] min-h-40'}`}
      >
        {messages.length === 0 && pending.length === 0 && (
          <p className="py-6 text-center text-[15px] text-muted">{t('incident.chatEmpty')}</p>
        )}
        {messages.map((m) => {
          const r = renderMessage(t, m);
          if (r.type === 'system')
            return (
              <p key={m.id} className="mx-auto max-w-[90%] rounded-full bg-primary-soft px-3 py-1.5 text-center text-[13px] font-medium text-primary-ink">
                {r.text}
              </p>
            );
          const mine = own(m);
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-[18px] px-3.5 py-2.5 text-[16px] leading-snug shadow-soft
                  ${mine ? 'rounded-br-md bg-primary text-on-primary' : 'rounded-bl-md border border-line bg-bg text-text'}`}
              >
                <span className={`mb-0.5 block text-[12px] font-semibold ${mine ? 'opacity-80' : 'text-muted'}`}>{senderLabel(m)}</span>
                <span className="flex items-start gap-1.5">
                  {r.type === 'location' && <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
                  {r.type === 'voice' && <Volume2 className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
                  <span className="whitespace-pre-line">{r.text}</span>
                </span>
                <span className={`mt-1 block text-right text-[11px] tabular ${mine ? 'opacity-75' : 'text-muted'}`}>{clock(m.created_at)}</span>
              </div>
            </div>
          );
        })}
        {pending.map((p) => (
          <div key={p.id} className="flex justify-end">
            <div className="max-w-[82%] rounded-[18px] rounded-br-md border-2 border-dashed border-primary/40 bg-primary-soft px-3.5 py-2.5 text-[16px] text-primary-ink">
              {p.body.startsWith('qr:') ? quickText(t, p.body.slice(3)) : p.kind === 'location' ? t('incident.locationMsg') : p.body}
              <span className="mt-1 flex items-center gap-1 text-[12px] font-medium text-muted">
                <Clock className="size-3.5" aria-hidden="true" />
                {p.failed ? t('finder.outboxFailed') + ' · ' : ''}
                {t('finder.outboxPending')}
              </span>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      {!disabled && (
        <div className="border-t border-line px-3 pb-3 pt-2.5">
          {quick.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-2">
              {quick.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => onSend(`qr:${k}`)}
                  className="min-h-12 rounded-full border-2 border-primary/30 bg-primary-soft px-4 text-[15px] font-semibold text-primary-ink transition active:scale-[.97] hover:border-primary"
                >
                  {quickText(t, k)}
                </button>
              ))}
            </div>
          )}
          <form onSubmit={submit} className="flex items-end gap-2">
            <label className="sr-only" htmlFor={`chat-${viewer}`}>
              {t('finder.chatLabel')}
            </label>
            <input
              id={`chat-${viewer}`}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('finder.chatPh')}
              maxLength={500}
              autoComplete="off"
              className="min-h-14 min-w-0 flex-1 rounded-[16px] border-2 border-line bg-bg px-4 text-[17px] focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              aria-label={t('common.send')}
              disabled={!text.trim()}
              className="grid size-14 shrink-0 place-items-center rounded-[16px] bg-primary text-on-primary transition active:scale-[.96] disabled:opacity-40"
            >
              <Send className="size-5" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

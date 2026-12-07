/** Finder-side escalation timer: 3 minutes without a parent reply → show the 102 card. */
export const ESCALATE_AFTER_MS = 3 * 60 * 1000;

export interface EscalationInput {
  finder_contact_at: string | null;
  parent_replied_at: string | null;
  escalate102: boolean;
}

export interface EscalationState {
  /** ms left on the countdown (0 when due), null when not running */
  remainingMs: number | null;
  escalated: boolean;
  replied: boolean;
}

/**
 * @param speed demo timer speed (×1 / ×10 / ×60)
 */
export function escalationState(i: EscalationInput, now: number, speed = 1): EscalationState {
  const replied = !!i.parent_replied_at && (!i.finder_contact_at || i.parent_replied_at >= i.finder_contact_at);
  if (i.escalate102) return { remainingMs: 0, escalated: true, replied };
  if (!i.finder_contact_at || replied) return { remainingMs: null, escalated: false, replied };
  const elapsed = (now - Date.parse(i.finder_contact_at)) * speed;
  const remaining = Math.max(0, ESCALATE_AFTER_MS - elapsed);
  return { remainingMs: remaining, escalated: remaining === 0, replied };
}

export function formatClock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Gentle reminders in Lost mode: at 5, 15 and 30 minutes. */
export const LOST_PROMPTS_MIN = [5, 15, 30];
export function duePrompt(startedAt: string, now: number, dismissed: number[]): number | null {
  const min = (now - Date.parse(startedAt)) / 60000;
  const due = LOST_PROMPTS_MIN.filter((m) => min >= m && !dismissed.includes(m));
  return due.length ? due[due.length - 1] : null;
}

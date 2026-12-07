import { describe, expect, it } from 'vitest';
import { foundThenClose, transition } from './machine';
import { ESCALATE_AFTER_MS, duePrompt, escalationState, formatClock } from './escalation';

describe('incident state machine', () => {
  it('none --scan--> scan logged, state unchanged', () => {
    expect(transition('none', { type: 'SCAN' })).toEqual({ state: 'none', effects: ['log_scan'], ok: true });
  });
  it('none --finder notifies--> finder_contact with timer + parent alert', () => {
    const t = transition('none', { type: 'FINDER_NOTIFY' });
    expect(t.state).toBe('finder_contact');
    expect(t.effects).toEqual(expect.arrayContaining(['create_incident', 'start_timer', 'notify_parent']));
  });
  it('parent reply stops the timer; timeout sets escalate102', () => {
    expect(transition('finder_contact', { type: 'PARENT_REPLY' }).effects).toEqual(['stop_timer']);
    const t = transition('finder_contact', { type: 'TIMEOUT' });
    expect(t).toEqual({ state: 'finder_contact', effects: ['set_escalate102'], ok: true });
  });
  it('any active state --Lost--> lost', () => {
    expect(transition('none', { type: 'LOST' }).state).toBe('lost');
    expect(transition('finder_contact', { type: 'LOST' }).state).toBe('lost');
  });
  it('lost --found by helper/finder/parent--> found --auto--> closed with cleanup', () => {
    for (const by of ['helper', 'finder', 'parent'] as const) {
      const t = foundThenClose('lost', by);
      expect(t.state).toBe('closed');
      expect(t.effects).toContain('cleanup');
    }
  });
  it('finder_contact --parent Табылды--> closed; a finder alone cannot close it', () => {
    expect(foundThenClose('finder_contact', 'parent').state).toBe('closed');
    expect(foundThenClose('finder_contact', 'finder').state).toBe('finder_contact');
  });
  it('a closed incident never reopens', () => {
    expect(transition('closed', { type: 'LOST' }).ok).toBe(false);
    expect(transition('closed', { type: 'FINDER_NOTIFY' }).ok).toBe(false);
    expect(transition('closed', { type: 'FOUND', by: 'parent' }).ok).toBe(false);
  });
});

describe('escalation timer', () => {
  const t0 = Date.parse('2026-12-11T10:00:00Z');
  const base = { finder_contact_at: new Date(t0).toISOString(), parent_replied_at: null, escalate102: false };

  it('counts down 3:00 and escalates at 0', () => {
    expect(escalationState(base, t0).remainingMs).toBe(ESCALATE_AFTER_MS);
    expect(escalationState(base, t0 + 60_000).remainingMs).toBe(120_000);
    expect(escalationState(base, t0 + 180_000)).toMatchObject({ remainingMs: 0, escalated: true });
  });
  it('demo speed ×60 escalates after 3 real seconds', () => {
    expect(escalationState(base, t0 + 3000, 60).escalated).toBe(true);
    expect(escalationState(base, t0 + 2000, 60).escalated).toBe(false);
  });
  it('a parent reply stops the countdown', () => {
    const s = escalationState({ ...base, parent_replied_at: new Date(t0 + 30_000).toISOString() }, t0 + 999_999);
    expect(s).toEqual({ remainingMs: null, escalated: false, replied: true });
  });
  it('the stored flag wins (demo fast-forward)', () => {
    expect(escalationState({ ...base, escalate102: true }, t0).escalated).toBe(true);
  });
  it('formats the clock and gentle Lost prompts', () => {
    expect(formatClock(180_000)).toBe('3:00');
    expect(formatClock(61_000)).toBe('1:01');
    const start = new Date(t0).toISOString();
    expect(duePrompt(start, t0 + 4 * 60_000, [])).toBeNull();
    expect(duePrompt(start, t0 + 6 * 60_000, [])).toBe(5);
    expect(duePrompt(start, t0 + 16 * 60_000, [5])).toBe(15);
  });
});

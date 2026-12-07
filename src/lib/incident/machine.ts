/**
 * Incident state machine (section 13), implemented explicitly:
 *
 *   none --scan--> (scan logged)
 *   none --finder notifies--> finder_contact
 *   finder_contact --parent replies--> finder_contact (timer stopped)
 *   finder_contact --3 min no reply--> finder_contact + escalate102 flag
 *   any --parent presses Lost--> lost
 *   lost --helper/finder "found" or parent "Табылды"--> found --auto--> closed (cleanup)
 *   finder_contact --parent "Табылды"--> found --> closed
 *
 * Cleanup on closed: revoke helper tokens, delete temp photo, hide data from helper/finder pages,
 * write summary to history.
 */
import type { IncidentStatus } from '../backend/types';

export type MachineState = IncidentStatus | 'none';

export type MachineEvent =
  | { type: 'SCAN' }
  | { type: 'FINDER_NOTIFY' }
  | { type: 'PARENT_REPLY' }
  | { type: 'TIMEOUT' }
  | { type: 'LOST' }
  | { type: 'FOUND'; by: 'parent' | 'helper' | 'finder' }
  | { type: 'CLOSE' };

export type Effect =
  | 'log_scan'
  | 'create_incident'
  | 'record_finder_location'
  | 'start_timer'
  | 'stop_timer'
  | 'set_escalate102'
  | 'notify_parent'
  | 'start_search'
  | 'notify_all'
  | 'cleanup';

export interface Transition {
  state: MachineState;
  effects: Effect[];
  /** false when the event is not allowed in this state (state unchanged) */
  ok: boolean;
}

const same = (state: MachineState, effects: Effect[] = []): Transition => ({ state, effects, ok: true });
const reject = (state: MachineState): Transition => ({ state, effects: [], ok: false });

export function transition(state: MachineState, event: MachineEvent): Transition {
  if (state === 'closed') {
    // a closed incident never reopens; a new scan of the same tag starts from 'none'
    return event.type === 'SCAN' ? same('closed', ['log_scan']) : reject(state);
  }
  switch (event.type) {
    case 'SCAN':
      return same(state, ['log_scan']);
    case 'FINDER_NOTIFY':
      if (state === 'none')
        return { state: 'finder_contact', effects: ['create_incident', 'record_finder_location', 'start_timer', 'notify_parent'], ok: true };
      if (state === 'finder_contact') return same(state, ['record_finder_location', 'notify_parent']);
      if (state === 'lost') return same('lost', ['record_finder_location', 'notify_parent', 'start_timer']);
      return reject(state);
    case 'PARENT_REPLY':
      if (state === 'finder_contact' || state === 'lost') return same(state, ['stop_timer']);
      return reject(state);
    case 'TIMEOUT':
      if (state === 'finder_contact' || state === 'lost') return same(state, ['set_escalate102']);
      return reject(state);
    case 'LOST':
      if (state === 'found') return reject(state);
      return { state: 'lost', effects: state === 'none' ? ['create_incident', 'start_search'] : ['start_search'], ok: true };
    case 'FOUND':
      if (state === 'lost') return { state: 'found', effects: ['notify_all'], ok: true };
      if (state === 'finder_contact' && event.by === 'parent') return { state: 'found', effects: ['notify_all'], ok: true };
      if (state === 'finder_contact') return same(state, ['notify_parent']);
      return reject(state);
    case 'CLOSE':
      if (state === 'found') return { state: 'closed', effects: ['cleanup'], ok: true };
      return reject(state);
  }
}

/** found always auto-advances to closed. */
export function foundThenClose(state: MachineState, by: 'parent' | 'helper' | 'finder'): Transition {
  const a = transition(state, { type: 'FOUND', by });
  if (!a.ok || a.state !== 'found') return a;
  const b = transition('found', { type: 'CLOSE' });
  return { state: b.state, effects: [...a.effects, ...b.effects], ok: true };
}

export const isActive = (s: MachineState) => s === 'finder_contact' || s === 'lost';

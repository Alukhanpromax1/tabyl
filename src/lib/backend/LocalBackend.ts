/**
 * LocalBackend — used when Supabase env vars are missing.
 * Stores everything in localStorage and syncs tabs/windows with BroadcastChannel,
 * so the whole product works on one laptop with two browser windows.
 * Authorisation rules mirror the Supabase RLS/RPC design: public calls go through tokens only.
 */
import type { Backend } from './Backend';
import { BackendError } from './errors';
import type {
  Child,
  ChildInput,
  FinderThread,
  GeoFix,
  Helper,
  HelperStatus,
  HelperView,
  Incident,
  LostForm,
  Message,
  Profile,
  PublicTag,
  Scan,
  Session,
  Tag,
  Topic,
  VoiceClip,
} from './types';
import { normalizeCode, randomCode, randomToken, uuid } from '../tokens';
import { foundThenClose, transition, type MachineState } from '../incident/machine';
import { shortUserAgent } from '../device';
import {
  DEMO_CHILD,
  DEMO_CLIPS,
  DEMO_EMAIL,
  DEMO_IDS,
  DEMO_PARENT_NAME,
  DEMO_PASSWORD,
  DEMO_CODE,
  DEMO_TOKEN,
} from '../../data/demo';

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
}
interface ClipRow extends VoiceClip {
  data_url?: string;
}

export interface Db {
  v: 1;
  users: UserRow[];
  profiles: Profile[];
  children: Child[];
  voice_clips: ClipRow[];
  tags: Tag[];
  scans: Scan[];
  incidents: Incident[];
  messages: Message[];
  helpers: Helper[];
  photos: Record<string, string>;
}

const DB_KEY = 'tabyl:db:v1';
const SESSION_KEY = 'tabyl:session:v1';
const CHANNEL = 'tabyl-sync';

const now = () => new Date().toISOString();
const emptyDb = (): Db => ({
  v: 1,
  users: [],
  profiles: [],
  children: [],
  voice_clips: [],
  tags: [],
  scans: [],
  incidents: [],
  messages: [],
  helpers: [],
  photos: {},
});

async function hashPassword(email: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`tabyl:${email.toLowerCase()}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  if (typeof FileReader === 'undefined') {
    // non-browser (tests): encode manually
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}`;
  }
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Older saves had one bilingual `notes_for_finder`: keep it as the Kazakh note. */
function migrate(db: Db): Db {
  for (const c of db.children as (Child & { notes_for_finder?: string })[]) {
    if (c.notes_for_finder !== undefined) {
      c.notes_for_finder_kk ??= c.notes_for_finder;
      c.notes_for_finder_ru ??= '';
      delete c.notes_for_finder;
    }
  }
  for (const t of db.tags) t.short_code ??= t.public_token === DEMO_TOKEN ? DEMO_CODE : uniqueCode(db);
  return db;
}

function uniqueCode(db: Db): string {
  for (;;) {
    const c = randomCode();
    if (!db.tags.some((t) => t.short_code === c)) return c;
  }
}

/** Seed: Айгерім (parent) + Айсұлтан (child) + fixed demo tag + 2 placeholder clips. */
export async function seedDemo(db: Db): Promise<void> {
  const created = '2026-12-01T09:00:00.000Z';
  db.users.push({
    id: DEMO_IDS.parent,
    email: DEMO_EMAIL,
    password_hash: await hashPassword(DEMO_EMAIL, DEMO_PASSWORD),
    display_name: DEMO_PARENT_NAME,
  });
  db.profiles.push({ id: DEMO_IDS.parent, display_name: DEMO_PARENT_NAME, lang: 'kk', created_at: created });
  db.children.push({ id: DEMO_IDS.child, parent_id: DEMO_IDS.parent, created_at: created, ...DEMO_CHILD });
  db.tags.push({
    id: DEMO_IDS.tag,
    child_id: DEMO_IDS.child,
    public_token: DEMO_TOKEN,
    short_code: DEMO_CODE,
    active: true,
    created_at: created,
    revoked_at: null,
  });
  DEMO_CLIPS.forEach((c, i) =>
    db.voice_clips.push({
      id: `00000000-0000-4000-8000-0000000000${i + 10}`,
      child_id: DEMO_IDS.child,
      label: c.label,
      storage_path: `demo:${c.file}`,
      duration_s: c.duration_s,
      placeholder: true,
    }),
  );
}

type Listener = () => void;

export class LocalBackend implements Backend {
  readonly mode = 'local' as const;
  private listeners = new Map<string, Set<Listener>>();
  private channel: BroadcastChannel | null = null;
  private ready: Promise<void>;
  private storage: Storage;

  constructor(storage: Storage = localStorage) {
    this.storage = storage;
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (e: MessageEvent<{ topics: string[] }>) => this.fire(e.data.topics, false);
    }
    if (typeof window !== 'undefined') {
      // fallback for browsers without BroadcastChannel: the storage event fires in other tabs
      window.addEventListener('storage', (e) => {
        if (e.key === `${DB_KEY}:ping` && e.newValue) {
          try {
            this.fire((JSON.parse(e.newValue) as { topics: string[] }).topics, false);
          } catch {
            /* ignore */
          }
        }
      });
    }
    this.ready = this.ensureSeed();
  }

  // ── storage helpers ───────────────────────────────────

  private async ensureSeed() {
    if (this.storage.getItem(DB_KEY)) return;
    const db = emptyDb();
    await seedDemo(db);
    this.write(db);
  }

  private read(): Db {
    try {
      const raw = this.storage.getItem(DB_KEY);
      if (raw) return migrate(JSON.parse(raw) as Db);
    } catch {
      /* corrupted → reset */
    }
    return emptyDb();
  }

  private write(db: Db) {
    try {
      this.storage.setItem(DB_KEY, JSON.stringify(db));
    } catch {
      throw new BackendError('storage_full');
    }
  }

  private async tx<T>(fn: (db: Db) => T | Promise<T>, topics: (db: Db, result: T) => Topic[] = () => []): Promise<T> {
    await this.ready;
    const db = this.read();
    const result = await fn(db);
    this.write(db);
    this.publish(topics(db, result));
    return result;
  }

  private async view<T>(fn: (db: Db) => T): Promise<T> {
    await this.ready;
    return fn(this.read());
  }

  private publish(topics: Topic[]) {
    if (!topics.length) return;
    const uniq = [...new Set(topics)];
    this.channel?.postMessage({ topics: uniq });
    try {
      this.storage.setItem(`${DB_KEY}:ping`, JSON.stringify({ topics: uniq, t: Date.now() }));
    } catch {
      /* ignore */
    }
    this.fire(uniq, true);
  }

  private fire(topics: string[], local: boolean) {
    void local;
    for (const t of topics) this.listeners.get(t)?.forEach((cb) => cb());
  }

  subscribe(topic: Topic, cb: () => void): () => void {
    let set = this.listeners.get(topic);
    if (!set) this.listeners.set(topic, (set = new Set()));
    set.add(cb);
    return () => set!.delete(cb);
  }

  /** every topic interested in a change to this incident */
  private incidentTopics(db: Db, inc: Incident): Topic[] {
    const tags = db.tags.filter((t) => t.child_id === inc.child_id).map((t) => `tag:${t.public_token}` as Topic);
    const helpers = db.helpers.filter((h) => h.incident_id === inc.id).map((h) => `helper:${h.link_token}` as Topic);
    return [`incident:${inc.id}`, `child:${inc.child_id}`, ...tags, ...helpers];
  }

  // ── auth ──────────────────────────────────────────────

  private sessionUserId(): string | null {
    try {
      const raw = this.storage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as { user_id: string }).user_id : null;
    } catch {
      return null;
    }
  }

  private requireUser(db: Db): UserRow {
    const id = this.sessionUserId();
    const u = id ? db.users.find((x) => x.id === id) : undefined;
    if (!u) throw new BackendError('unauthorized');
    return u;
  }

  private myChild(db: Db): Child {
    const u = this.requireUser(db);
    const c = db.children.find((x) => x.parent_id === u.id);
    if (!c) throw new BackendError('not_found');
    return c;
  }

  private myIncident(db: Db, id: string): Incident {
    const c = this.myChild(db);
    const inc = db.incidents.find((x) => x.id === id && x.child_id === c.id);
    if (!inc) throw new BackendError('not_found');
    return inc;
  }

  async getSession(): Promise<Session | null> {
    return this.view((db) => {
      const id = this.sessionUserId();
      const u = id ? db.users.find((x) => x.id === id) : undefined;
      return u ? { user_id: u.id, email: u.email, display_name: u.display_name } : null;
    });
  }

  async signIn(email: string, password: string): Promise<Session> {
    await this.ready;
    const db = this.read();
    const u = db.users.find((x) => x.email === email.trim().toLowerCase());
    if (!u || u.password_hash !== (await hashPassword(u.email, password))) throw new BackendError('wrong_credentials');
    this.storage.setItem(SESSION_KEY, JSON.stringify({ user_id: u.id }));
    this.publish(['auth']);
    return { user_id: u.id, email: u.email, display_name: u.display_name };
  }

  async signUp(email: string, password: string, displayName: string): Promise<Session> {
    const e = email.trim().toLowerCase();
    const hash = await hashPassword(e, password);
    const s = await this.tx((db) => {
      if (db.users.some((x) => x.email === e)) throw new BackendError('exists');
      const id = uuid();
      db.users.push({ id, email: e, password_hash: hash, display_name: displayName.trim() });
      db.profiles.push({ id, display_name: displayName.trim(), lang: 'kk', created_at: now() });
      return { user_id: id, email: e, display_name: displayName.trim() };
    });
    this.storage.setItem(SESSION_KEY, JSON.stringify({ user_id: s.user_id }));
    this.publish(['auth']);
    return s;
  }

  async signOut(): Promise<void> {
    this.storage.removeItem(SESSION_KEY);
    this.publish(['auth']);
  }

  // ── parent: child ─────────────────────────────────────

  async getMyChild(): Promise<Child | null> {
    return this.view((db) => {
      const u = this.requireUser(db);
      return db.children.find((x) => x.parent_id === u.id) ?? null;
    });
  }

  async saveChild(input: ChildInput): Promise<Child> {
    return this.tx(
      (db) => {
        const u = this.requireUser(db);
        let c = db.children.find((x) => x.parent_id === u.id);
        const clean: ChildInput = {
          first_name: input.first_name.trim().split(/\s+/)[0] ?? '',
          age: Math.max(2, Math.min(17, Math.round(input.age))),
          speaks: input.speaks,
          responds_to_name: input.responds_to_name,
          fears: input.fears.slice(0, 12),
          calms: input.calms.slice(0, 12),
          attractions: input.attractions.slice(0, 12),
          notes_for_finder_kk: (input.notes_for_finder_kk ?? '').slice(0, 280),
          notes_for_finder_ru: (input.notes_for_finder_ru ?? '').slice(0, 280),
        };
        if (c) Object.assign(c, clean);
        else {
          c = { id: uuid(), parent_id: u.id, created_at: now(), ...clean };
          db.children.push(c);
        }
        if (!db.tags.some((t) => t.child_id === c!.id && t.active)) {
          db.tags.push({
            id: uuid(),
            child_id: c.id,
            public_token: randomToken(),
            short_code: uniqueCode(db),
            active: true,
            created_at: now(),
            revoked_at: null,
          });
        }
        return c;
      },
      (db, c) => [`child:${c.id}`, ...db.tags.filter((t) => t.child_id === c.id).map((t) => `tag:${t.public_token}` as Topic)],
    );
  }

  private clipOut = (c: ClipRow): VoiceClip => ({
    id: c.id,
    child_id: c.child_id,
    label: c.label,
    storage_path: c.storage_path,
    duration_s: c.duration_s,
    placeholder: c.placeholder,
    url: c.storage_path.startsWith('demo:') ? c.storage_path.slice(5) : c.data_url,
  });

  async listVoiceClips(childId: string): Promise<VoiceClip[]> {
    return this.view((db) => {
      const c = this.myChild(db);
      if (c.id !== childId) throw new BackendError('forbidden');
      return db.voice_clips.filter((v) => v.child_id === childId).map(this.clipOut);
    });
  }

  async addVoiceClip(childId: string, blob: Blob, label: string, durationS: number): Promise<VoiceClip> {
    const dataUrl = await blobToDataUrl(blob);
    return this.tx(
      (db) => {
        const c = this.myChild(db);
        if (c.id !== childId) throw new BackendError('forbidden');
        const id = uuid();
        const row: ClipRow = {
          id,
          child_id: childId,
          label: label.trim().slice(0, 120),
          storage_path: `voice/${childId}/${id}`,
          duration_s: Math.round(durationS),
          data_url: dataUrl,
        };
        db.voice_clips.push(row);
        return this.clipOut(row);
      },
      (db) => [`child:${childId}`, ...db.tags.filter((t) => t.child_id === childId).map((t) => `tag:${t.public_token}` as Topic)],
    );
  }

  async deleteVoiceClip(clipId: string): Promise<void> {
    await this.tx(
      (db) => {
        const c = this.myChild(db);
        db.voice_clips = db.voice_clips.filter((v) => !(v.id === clipId && v.child_id === c.id));
        return c.id;
      },
      (db, childId) => [`child:${childId}`, ...db.tags.filter((t) => t.child_id === childId).map((t) => `tag:${t.public_token}` as Topic)],
    );
  }

  async getActiveTag(childId: string): Promise<Tag | null> {
    return this.view((db) => {
      const c = this.myChild(db);
      if (c.id !== childId) throw new BackendError('forbidden');
      return db.tags.find((t) => t.child_id === childId && t.active) ?? null;
    });
  }

  async rotateTag(childId: string): Promise<Tag> {
    let oldToken = '';
    return this.tx(
      (db) => {
        const c = this.myChild(db);
        if (c.id !== childId) throw new BackendError('forbidden');
        for (const t of db.tags)
          if (t.child_id === childId && t.active) {
            t.active = false;
            t.revoked_at = now();
            oldToken = t.public_token;
          }
        const tag: Tag = { id: uuid(), child_id: childId, public_token: randomToken(), short_code: uniqueCode(db), active: true, created_at: now(), revoked_at: null };
        db.tags.push(tag);
        return tag;
      },
      (_db, tag) => [`child:${childId}`, `tag:${tag.public_token}`, ...(oldToken ? [`tag:${oldToken}` as Topic] : [])],
    );
  }

  async listScans(childId: string): Promise<Scan[]> {
    return this.view((db) => {
      const c = this.myChild(db);
      if (c.id !== childId) throw new BackendError('forbidden');
      const tagIds = new Set(db.tags.filter((t) => t.child_id === childId).map((t) => t.id));
      return db.scans.filter((s) => tagIds.has(s.tag_id)).sort((a, b) => b.created_at.localeCompare(a.created_at));
    });
  }

  async listIncidents(childId: string): Promise<Incident[]> {
    return this.view((db) => {
      const c = this.myChild(db);
      if (c.id !== childId) throw new BackendError('forbidden');
      return db.incidents.filter((i) => i.child_id === childId).sort((a, b) => b.started_at.localeCompare(a.started_at));
    });
  }

  async clearHistory(childId: string): Promise<void> {
    await this.tx(
      (db) => {
        const c = this.myChild(db);
        if (c.id !== childId) throw new BackendError('forbidden');
        const tagIds = new Set(db.tags.filter((t) => t.child_id === childId).map((t) => t.id));
        db.scans = db.scans.filter((s) => !tagIds.has(s.tag_id));
        const closed = new Set(db.incidents.filter((i) => i.child_id === childId && i.status === 'closed').map((i) => i.id));
        db.incidents = db.incidents.filter((i) => !closed.has(i.id));
        db.messages = db.messages.filter((m) => !closed.has(m.incident_id));
        db.helpers = db.helpers.filter((h) => !closed.has(h.incident_id));
      },
      () => [`child:${childId}`],
    );
  }

  async deleteAllData(): Promise<void> {
    await this.tx(
      (db) => {
        const u = this.requireUser(db);
        const childIds = new Set(db.children.filter((c) => c.parent_id === u.id).map((c) => c.id));
        const tagIds = new Set(db.tags.filter((t) => childIds.has(t.child_id)).map((t) => t.id));
        const incIds = new Set(db.incidents.filter((i) => childIds.has(i.child_id)).map((i) => i.id));
        const tokens = db.tags.filter((t) => tagIds.has(t.id)).map((t) => t.public_token);
        for (const i of db.incidents) if (incIds.has(i.id) && i.temp_photo_path) delete db.photos[i.temp_photo_path];
        db.children = db.children.filter((c) => !childIds.has(c.id));
        db.voice_clips = db.voice_clips.filter((v) => !childIds.has(v.child_id));
        db.tags = db.tags.filter((t) => !tagIds.has(t.id));
        db.scans = db.scans.filter((s) => !tagIds.has(s.tag_id));
        db.incidents = db.incidents.filter((i) => !incIds.has(i.id));
        db.messages = db.messages.filter((m) => !incIds.has(m.incident_id));
        db.helpers = db.helpers.filter((h) => !incIds.has(h.incident_id));
        return { childIds: [...childIds], tokens };
      },
      (_db, r) => [...r.childIds.map((id) => `child:${id}` as Topic), ...r.tokens.map((t) => `tag:${t}` as Topic), 'auth'],
    );
  }

  // ── parent: incidents ─────────────────────────────────

  async getIncident(id: string): Promise<Incident | null> {
    return this.view((db) => {
      try {
        return this.myIncident(db, id);
      } catch {
        return null;
      }
    });
  }

  async getActiveIncident(childId: string): Promise<Incident | null> {
    return this.view((db) => activeIncident(db, childId));
  }

  async listMessages(incidentId: string): Promise<Message[]> {
    return this.view((db) => {
      this.myIncident(db, incidentId);
      return db.messages.filter((m) => m.incident_id === incidentId).sort((a, b) => a.created_at.localeCompare(b.created_at));
    });
  }

  async sendParentMessage(incidentId: string, body: string): Promise<void> {
    await this.tx(
      (db) => {
        const inc = this.myIncident(db, incidentId);
        if (inc.status === 'closed') throw new BackendError('invalid_state');
        transition(inc.status, { type: 'PARENT_REPLY' });
        pushMessage(db, inc.id, 'parent', body.slice(0, 500), 'text');
        inc.parent_replied_at = now();
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async requestVoice(incidentId: string): Promise<void> {
    await this.tx(
      (db) => {
        const inc = this.myIncident(db, incidentId);
        inc.voice_requested_at = now();
        inc.parent_replied_at = inc.parent_replied_at ?? now();
        pushMessage(db, inc.id, 'system', 'sys:voice_requested', 'text');
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async startLost(childId: string): Promise<Incident> {
    return this.tx(
      (db) => {
        const c = this.myChild(db);
        if (c.id !== childId) throw new BackendError('forbidden');
        let inc = activeIncident(db, childId);
        const state: MachineState = inc ? inc.status : 'none';
        const tr = transition(state, { type: 'LOST' });
        if (!tr.ok) throw new BackendError('invalid_state');
        if (!inc) {
          inc = newIncident(childId, 'lost');
          db.incidents.push(inc);
        }
        if (inc.status !== 'lost') {
          inc.status = 'lost';
          inc.lost_at = now();
          inc.last_seen_at = inc.last_seen_at ?? now();
          pushMessage(db, inc.id, 'system', 'sys:lost', 'text');
        }
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async updateLost(incidentId: string, form: LostForm): Promise<Incident> {
    const photo = form.photo ? await blobToDataUrl(form.photo) : null;
    return this.tx(
      (db) => {
        const inc = this.myIncident(db, incidentId);
        if (inc.status !== 'lost') throw new BackendError('invalid_state');
        inc.last_seen_lat = form.last_seen_lat;
        inc.last_seen_lng = form.last_seen_lng;
        inc.last_seen_text = form.last_seen_text.slice(0, 200);
        inc.last_seen_at = new Date(Date.now() - form.minutes_ago * 60000).toISOString();
        inc.clothing_today = form.clothing_today.slice(0, 200);
        if (photo) {
          if (inc.temp_photo_path) delete db.photos[inc.temp_photo_path];
          const path = `temp/${inc.id}/${uuid()}.jpg`;
          db.photos[path] = photo;
          inc.temp_photo_path = path;
        } else if (form.photo === null && inc.temp_photo_path) {
          delete db.photos[inc.temp_photo_path];
          inc.temp_photo_path = null;
        }
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async markFound(incidentId: string): Promise<Incident> {
    return this.tx(
      (db) => {
        const inc = this.myIncident(db, incidentId);
        const tr = foundThenClose(inc.status, 'parent');
        if (!tr.ok || tr.state !== 'closed') throw new BackendError('invalid_state');
        closeIncident(db, inc);
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async inviteHelper(incidentId: string, priority: number[] = [0, 1, 2, 3, 4, 5]): Promise<Helper> {
    return this.tx(
      (db) => {
        const inc = this.myIncident(db, incidentId);
        if (inc.status !== 'lost') throw new BackendError('invalid_state');
        const assigned = db.helpers.filter((h) => h.incident_id === inc.id).map((h) => h.sector_index);
        const free = priority.find((s) => !assigned.includes(s));
        const helper: Helper = {
          id: uuid(),
          incident_id: inc.id,
          name: '',
          sector_index: free ?? priority[assigned.length % priority.length],
          link_token: randomToken(),
          status: 'invited',
          joined_at: null,
          created_at: now(),
        };
        db.helpers.push(helper);
        return { inc, helper };
      },
      (db, r) => this.incidentTopics(db, r.inc),
    ).then((r) => r.helper);
  }

  async listHelpers(incidentId: string): Promise<Helper[]> {
    return this.view((db) => {
      this.myIncident(db, incidentId);
      return db.helpers.filter((h) => h.incident_id === incidentId).sort((a, b) => a.created_at.localeCompare(b.created_at));
    });
  }

  async photoUrl(incident: Incident): Promise<string | null> {
    return this.view((db) => (incident.temp_photo_path ? (db.photos[incident.temp_photo_path] ?? null) : null));
  }

  async escalate(incidentId: string): Promise<void> {
    await this.tx(
      (db) => {
        const inc = this.myIncident(db, incidentId);
        escalateIncident(db, inc, true);
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  // ── public: finder ────────────────────────────────────

  async getPublicTag(token: string): Promise<PublicTag | null> {
    return this.view((db) => {
      const tag = db.tags.find((t) => t.public_token === token);
      if (!tag) return null;
      const child = db.children.find((c) => c.id === tag.child_id);
      if (!child || !tag.active) {
        return {
          active: false,
          first_name: '',
          age: 0,
          speaks: 'no',
          responds_to_name: 'no',
          fears: [],
          calms: [],
          attractions: [],
          notes_for_finder_kk: '',
          notes_for_finder_ru: '',
          voice_clips: [],
          incident_active: false,
        };
      }
      return {
        active: true,
        first_name: child.first_name,
        age: child.age,
        speaks: child.speaks,
        responds_to_name: child.responds_to_name,
        fears: child.fears,
        calms: child.calms,
        attractions: child.attractions,
        notes_for_finder_kk: child.notes_for_finder_kk,
        notes_for_finder_ru: child.notes_for_finder_ru,
        voice_clips: db.voice_clips
          .filter((v) => v.child_id === child.id)
          .map((v) => this.clipOut(v))
          .map((v) => ({ id: v.id, label: v.label, url: v.url ?? '', duration_s: v.duration_s, placeholder: v.placeholder })),
        incident_active: !!activeIncident(db, child.id),
      };
    });
  }

  private activeTagOrThrow(db: Db, token: string): Tag {
    const tag = db.tags.find((t) => t.public_token === token && t.active);
    if (!tag) throw new BackendError('not_found');
    return tag;
  }

  async findTagByCode(code: string): Promise<string | null> {
    const c = normalizeCode(code);
    if (!c) return null;
    return this.read().tags.find((t) => t.short_code === c && t.active)?.public_token ?? null;
  }

  async logScan(token: string, fix: GeoFix | null): Promise<void> {
    await this.tx(
      (db) => {
        const tag = this.activeTagOrThrow(db, token);
        db.scans.push({
          id: uuid(),
          tag_id: tag.id,
          created_at: now(),
          lat: fix?.lat ?? null,
          lng: fix?.lng ?? null,
          accuracy_m: fix?.accuracy_m ?? null,
          user_agent_short: shortUserAgent(),
        });
        return tag;
      },
      (_db, tag) => [`child:${tag.child_id}`],
    );
  }

  async finderNotify(token: string, fix: GeoFix | null, placeText: string): Promise<FinderThread> {
    const inc = await this.tx(
      (db) => {
        const tag = this.activeTagOrThrow(db, token);
        let inc = activeIncident(db, tag.child_id);
        const tr = transition(inc ? inc.status : 'none', { type: 'FINDER_NOTIFY' });
        if (!tr.ok) throw new BackendError('invalid_state');
        if (!inc) {
          inc = newIncident(tag.child_id, 'finder_contact');
          db.incidents.push(inc);
        }
        const first = !inc.finder_contact_at;
        if (fix) {
          inc.finder_lat = fix.lat;
          inc.finder_lng = fix.lng;
          inc.finder_accuracy_m = fix.accuracy_m;
        }
        if (placeText) inc.finder_place_text = placeText.slice(0, 200);
        if (first) {
          inc.finder_contact_at = now();
          pushMessage(db, inc.id, 'system', 'sys:finder_notified', 'text');
        }
        pushMessage(
          db,
          inc.id,
          'finder',
          JSON.stringify(fix ? { lat: fix.lat, lng: fix.lng, acc: fix.accuracy_m, text: placeText || undefined } : { text: placeText }),
          'location',
        );
        // attach the location to this device's latest scan, so History shows where it happened
        const scan = db.scans
          .filter((s) => s.tag_id === tag.id && s.lat == null && Date.now() - Date.parse(s.created_at) < 30 * 60000)
          .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
        if (scan && fix) {
          scan.lat = fix.lat;
          scan.lng = fix.lng;
          scan.accuracy_m = fix.accuracy_m;
        }
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
    return (await this.getFinderThread(token, inc.id))!;
  }

  async getFinderThread(token: string, incidentId: string): Promise<FinderThread | null> {
    return this.view((db) => {
      const tag = db.tags.find((t) => t.public_token === token);
      const inc = db.incidents.find((i) => i.id === incidentId);
      if (!tag || !inc || inc.child_id !== tag.child_id) return null;
      const closed = inc.status === 'closed';
      return {
        incident_id: inc.id,
        status: inc.status,
        finder_contact_at: inc.finder_contact_at,
        parent_replied_at: inc.parent_replied_at,
        escalate102: inc.escalate102,
        voice_requested_at: inc.voice_requested_at,
        // once closed, the finder no longer sees the conversation
        messages: closed
          ? []
          : db.messages
              .filter((m) => m.incident_id === inc.id && m.sender !== 'helper')
              .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      };
    });
  }

  async finderSend(token: string, incidentId: string, body: string, kind: Message['kind'] = 'text'): Promise<void> {
    await this.tx(
      (db) => {
        const tag = this.activeTagOrThrow(db, token);
        const inc = db.incidents.find((i) => i.id === incidentId && i.child_id === tag.child_id);
        if (!inc || inc.status === 'closed') throw new BackendError('invalid_state');
        pushMessage(db, inc.id, 'finder', body.slice(0, 500), kind);
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async finderEscalate(token: string, incidentId: string): Promise<void> {
    await this.tx(
      (db) => {
        const tag = this.activeTagOrThrow(db, token);
        const inc = db.incidents.find((i) => i.id === incidentId && i.child_id === tag.child_id);
        if (!inc) throw new BackendError('not_found');
        escalateIncident(db, inc, false);
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  // ── public: helper ────────────────────────────────────

  async getHelperView(linkToken: string): Promise<HelperView | null> {
    return this.view((db) => {
      const h = db.helpers.find((x) => x.link_token === linkToken);
      if (!h) return null;
      const inc = db.incidents.find((i) => i.id === h.incident_id);
      if (!inc || inc.status === 'closed' || inc.status === 'found') return { closed: true };
      const child = db.children.find((c) => c.id === inc.child_id);
      if (!child) return { closed: true };
      return {
        closed: false,
        helper: { id: h.id, name: h.name, sector_index: h.sector_index, status: h.status },
        child: {
          first_name: child.first_name,
          age: child.age,
          speaks: child.speaks,
          responds_to_name: child.responds_to_name,
          attractions: child.attractions,
        },
        clothing_today: inc.clothing_today,
        last_seen:
          inc.last_seen_lat != null && inc.last_seen_lng != null
            ? { lat: inc.last_seen_lat, lng: inc.last_seen_lng, text: inc.last_seen_text, at: inc.last_seen_at }
            : null,
        temp_photo_url: inc.temp_photo_path ? (db.photos[inc.temp_photo_path] ?? null) : null,
        voice_clips: db.voice_clips
          .filter((v) => v.child_id === child.id)
          .map((v) => this.clipOut(v))
          .map((v) => ({ id: v.id, label: v.label, url: v.url ?? '', duration_s: v.duration_s, placeholder: v.placeholder })),
        messages: db.messages
          .filter(
            (m) =>
              m.incident_id === inc.id &&
              (m.sender === 'parent' || m.sender === 'system' || (m.sender === 'helper' && m.helper_id === h.id)),
          )
          .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      };
    });
  }

  private helperOrThrow(db: Db, linkToken: string): { h: Helper; inc: Incident } {
    const h = db.helpers.find((x) => x.link_token === linkToken);
    const inc = h && db.incidents.find((i) => i.id === h.incident_id);
    if (!h || !inc) throw new BackendError('not_found');
    if (inc.status !== 'lost') throw new BackendError('invalid_state');
    return { h, inc };
  }

  async helperJoin(linkToken: string, name: string): Promise<void> {
    await this.tx(
      (db) => {
        const { h, inc } = this.helperOrThrow(db, linkToken);
        const first = !h.joined_at;
        h.name = name.trim().slice(0, 40);
        h.status = h.status === 'invited' ? 'searching' : h.status;
        h.joined_at = h.joined_at ?? now();
        if (first) pushMessage(db, inc.id, 'system', sys('helper_joined', { name: h.name, sector: h.sector_index + 1 }), 'text');
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async helperSetStatus(linkToken: string, status: HelperStatus): Promise<void> {
    await this.tx(
      (db) => {
        const { h, inc } = this.helperOrThrow(db, linkToken);
        if (h.status !== status && status === 'checked')
          pushMessage(db, inc.id, 'system', sys('helper_checked', { name: h.name, sector: h.sector_index + 1 }), 'text');
        h.status = status;
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async helperFound(linkToken: string, fix: GeoFix | null): Promise<void> {
    await this.tx(
      (db) => {
        const { h, inc } = this.helperOrThrow(db, linkToken);
        pushMessage(db, inc.id, 'system', sys('helper_found', { name: h.name }), 'text');
        if (fix) pushMessage(db, inc.id, 'helper', JSON.stringify({ lat: fix.lat, lng: fix.lng, acc: fix.accuracy_m }), 'location', h.id);
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  async helperSend(linkToken: string, body: string): Promise<void> {
    await this.tx(
      (db) => {
        const { h, inc } = this.helperOrThrow(db, linkToken);
        pushMessage(db, inc.id, 'helper', body.slice(0, 500), 'text', h.id);
        return inc;
      },
      (db, inc) => this.incidentTopics(db, inc),
    );
  }

  // ── demo ──────────────────────────────────────────────

  async resetDemo(): Promise<void> {
    await this.ready;
    const before = this.read();
    const topics: Topic[] = [
      'auth',
      ...before.children.map((c) => `child:${c.id}` as Topic),
      ...before.incidents.map((i) => `incident:${i.id}` as Topic),
      ...before.tags.map((t) => `tag:${t.public_token}` as Topic),
      ...before.helpers.map((h) => `helper:${h.link_token}` as Topic),
    ];
    // keep accounts people registered themselves, wipe the demo family and all incidents
    const db = emptyDb();
    db.users = before.users.filter((u) => u.id !== DEMO_IDS.parent);
    db.profiles = before.profiles.filter((p) => p.id !== DEMO_IDS.parent);
    const keepChildren = before.children.filter((c) => c.parent_id !== DEMO_IDS.parent);
    db.children = keepChildren;
    const keepIds = new Set(keepChildren.map((c) => c.id));
    db.voice_clips = before.voice_clips.filter((v) => keepIds.has(v.child_id));
    db.tags = before.tags.filter((t) => keepIds.has(t.child_id));
    await seedDemo(db);
    this.write(db);
    this.storage.setItem(SESSION_KEY, JSON.stringify({ user_id: DEMO_IDS.parent }));
    this.publish([...topics, `child:${DEMO_IDS.child}`, `tag:${DEMO_TOKEN}`]);
  }
}

// ── pure helpers shared by the methods ──────────────────

function newIncident(childId: string, status: 'finder_contact' | 'lost'): Incident {
  const t = now();
  return {
    id: uuid(),
    child_id: childId,
    status,
    started_at: t,
    closed_at: null,
    last_seen_lat: null,
    last_seen_lng: null,
    last_seen_text: '',
    last_seen_at: status === 'lost' ? t : null,
    clothing_today: '',
    temp_photo_path: null,
    finder_lat: null,
    finder_lng: null,
    finder_accuracy_m: null,
    finder_place_text: '',
    finder_contact_at: null,
    parent_replied_at: null,
    escalate102: false,
    voice_requested_at: null,
    lost_at: status === 'lost' ? t : null,
    found_at: null,
    summary: null,
  };
}

export function activeIncident(db: Db, childId: string): Incident | null {
  return (
    db.incidents
      .filter((i) => i.child_id === childId && (i.status === 'finder_contact' || i.status === 'lost'))
      .sort((a, b) => b.started_at.localeCompare(a.started_at))[0] ?? null
  );
}

function sys(key: string, params?: Record<string, unknown>) {
  return params ? `sys:${key}|${JSON.stringify(params)}` : `sys:${key}`;
}

function pushMessage(db: Db, incidentId: string, sender: Message['sender'], body: string, kind: Message['kind'], helperId: string | null = null) {
  // keep ordering stable even when two messages land in the same millisecond
  const last = db.messages.filter((m) => m.incident_id === incidentId).at(-1);
  let t = Date.now();
  if (last && Date.parse(last.created_at) >= t) t = Date.parse(last.created_at) + 1;
  db.messages.push({ id: uuid(), incident_id: incidentId, sender, helper_id: helperId, body, kind, created_at: new Date(t).toISOString() });
}

function escalateIncident(db: Db, inc: Incident, force: boolean) {
  if (inc.escalate102) return;
  const tr = transition(inc.status, { type: 'TIMEOUT' });
  if (!tr.ok) return;
  if (!force && inc.parent_replied_at) return;
  inc.escalate102 = true;
  if (!inc.finder_contact_at) inc.finder_contact_at = new Date(Date.now() - 180_000).toISOString();
  pushMessage(db, inc.id, 'system', 'sys:escalated', 'text');
}

/** Cleanup on closed: revoke helper links, delete temp photo, write summary to history. */
function closeIncident(db: Db, inc: Incident) {
  const t = now();
  const tagIds = new Set(db.tags.filter((x) => x.child_id === inc.child_id).map((x) => x.id));
  const scans = db.scans.filter((s) => tagIds.has(s.tag_id) && s.created_at >= inc.started_at).length;
  const helpers = db.helpers.filter((h) => h.incident_id === inc.id && h.joined_at).length;
  inc.found_at = t;
  inc.closed_at = t;
  inc.status = 'closed';
  if (inc.temp_photo_path) {
    delete db.photos[inc.temp_photo_path];
    inc.temp_photo_path = null;
  }
  inc.summary = {
    duration_min: Math.max(1, Math.round((Date.parse(t) - Date.parse(inc.started_at)) / 60000)),
    scans,
    helpers,
    outcome: 'found',
  };
  pushMessage(db, inc.id, 'system', 'sys:found', 'text');
  pushMessage(db, inc.id, 'system', 'sys:closed', 'text');
}

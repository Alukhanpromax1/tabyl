/**
 * SupabaseBackend — used when VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are set.
 * Mirrors LocalBackend exactly; the rules live in supabase/schema.sql:
 *   - parents read their own rows through RLS; every write is a SECURITY DEFINER function
 *   - finders and helpers never log in: public functions are authorised by an unguessable token
 *   - realtime: functions broadcast a "ping" per topic; we refetch (useLive also polls)
 */
import { createClient, type RealtimeChannel, type SupabaseClient } from '@supabase/supabase-js';
import type { Backend } from './Backend';
import { BackendError, type BackendErrorCode } from './errors';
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
  PublicTag,
  Scan,
  Session,
  Tag,
  Topic,
  VoiceClip,
} from './types';
import { uuid } from '../tokens';
import { shortUserAgent } from '../device';
import { normalizeCode } from '../tokens';
import { DEMO_EMAIL, DEMO_PASSWORD } from '../../data/demo';

const VOICE = 'voice';
const PHOTOS = 'temp-photos';
const CODES: BackendErrorCode[] = ['unauthorized', 'forbidden', 'not_found', 'invalid_state', 'storage_full'];

interface PgError {
  message?: string;
  code?: string;
  status?: number;
}

/** Postgres → app error codes. Functions raise plain words ('not_found', 'invalid_state', …). */
export function toBackendError(e: unknown): BackendError {
  if (e instanceof BackendError) return e;
  const err = (e ?? {}) as PgError;
  const msg = String(err.message ?? '');
  const hit = CODES.find((c) => msg === c || msg.startsWith(`${c}:`) || msg.startsWith(`${c} `));
  if (hit) return new BackendError(hit, msg);
  if (err.code === '42501' || /permission denied/i.test(msg)) return new BackendError('forbidden', msg);
  if (err.code === 'PGRST301' || /JWT/i.test(msg)) return new BackendError('unauthorized', msg);
  if (/Failed to fetch|NetworkError|fetch failed|Load failed/i.test(msg)) return new BackendError('network', msg);
  return new BackendError('invalid_state', msg || 'unknown');
}

const TS = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?([+-]\d\d:\d\d|Z)$/;

/** Postgres timestamps ("…+00:00", µs) → the same ISO strings LocalBackend produces. */
export function normalize<T>(v: T): T {
  if (typeof v === 'string') return (TS.test(v) ? new Date(v).toISOString() : v) as T;
  if (Array.isArray(v)) return v.map(normalize) as T;
  if (v && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) out[k] = normalize(x);
    return out as T;
  }
  return v;
}

function extFor(type: string): string {
  if (type.includes('ogg')) return 'ogg';
  if (type.includes('mp4') || type.includes('aac')) return 'm4a';
  if (type.includes('mpeg')) return 'mp3';
  if (type.includes('wav')) return 'wav';
  return 'webm';
}

type ClipJson = { id: string; label: string; storage_path: string; duration_s: number; placeholder?: boolean };

export class SupabaseBackend implements Backend {
  readonly mode = 'supabase' as const;
  private sb: SupabaseClient;
  private channels = new Map<string, { ch: RealtimeChannel | null; cbs: Set<() => void> }>();

  constructor(
    url = import.meta.env.VITE_SUPABASE_URL as string,
    key = import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    /** injected in tests */
    fetchImpl?: typeof fetch,
  ) {
    this.sb = createClient(url, key, {
      auth: { persistSession: typeof window !== 'undefined', autoRefreshToken: typeof window !== 'undefined', storageKey: 'tabyl:sb-auth' },
      ...(fetchImpl ? { global: { fetch: fetchImpl } } : {}),
    });
    this.sb.auth.onAuthStateChange(() => this.fire('auth'));
  }

  // ── plumbing ──────────────────────────────────────────

  private async rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
    let res;
    try {
      res = await this.sb.rpc(fn, args);
    } catch (e) {
      throw toBackendError(e);
    }
    if (res.error) throw toBackendError(res.error);
    return normalize(res.data as T);
  }

  private async select<T>(q: PromiseLike<{ data: unknown; error: PgError | null }>): Promise<T> {
    let res;
    try {
      res = await q;
    } catch (e) {
      throw toBackendError(e);
    }
    if (res.error) throw toBackendError(res.error);
    return normalize(res.data as T);
  }

  private fire(topic: string) {
    this.channels.get(topic)?.cbs.forEach((cb) => cb());
  }

  private clipUrl(path: string): string {
    if (path.startsWith('demo:')) return path.slice(5);
    return this.sb.storage.from(VOICE).getPublicUrl(path).data.publicUrl;
  }

  private photoPublicUrl(path: string | null | undefined): string | null {
    return path ? this.sb.storage.from(PHOTOS).getPublicUrl(path).data.publicUrl : null;
  }

  private publicClips(list: ClipJson[] | null | undefined): PublicTag['voice_clips'] {
    return (list ?? []).map((c) => ({ id: c.id, label: c.label, url: this.clipUrl(c.storage_path), duration_s: c.duration_s, placeholder: c.placeholder }));
  }

  private async removeObjects(bucket: string, paths: (string | null | undefined)[]) {
    const list = paths.filter((p): p is string => !!p && !p.startsWith('demo:'));
    if (!list.length) return;
    // best effort: the database row is already gone, a stray object is unreachable without its path
    await this.sb.storage.from(bucket).remove(list).catch(() => undefined);
  }

  private async userId(): Promise<string> {
    const { data } = await this.sb.auth.getSession();
    if (!data.session) throw new BackendError('unauthorized');
    return data.session.user.id;
  }

  // ── auth ──────────────────────────────────────────────

  async getSession(): Promise<Session | null> {
    const { data } = await this.sb.auth.getSession();
    const u = data.session?.user;
    if (!u) return null;
    const meta = (u.user_metadata ?? {}) as { display_name?: string };
    let name = meta.display_name ?? '';
    if (!name) {
      const p = await this.sb.from('profiles').select('display_name').eq('id', u.id).maybeSingle();
      name = (p.data as { display_name?: string } | null)?.display_name ?? '';
    }
    return { user_id: u.id, email: u.email ?? '', display_name: name };
  }

  async signIn(email: string, password: string): Promise<Session> {
    const { error } = await this.sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      if (/fetch/i.test(error.message)) throw new BackendError('network', error.message);
      throw new BackendError('wrong_credentials', error.message);
    }
    return (await this.getSession())!;
  }

  async signUp(email: string, password: string, displayName: string): Promise<Session | 'confirm_email'> {
    const redirect = `${window.location.origin}${window.location.pathname}#/app`;
    const { data, error } = await this.sb.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { display_name: displayName.trim().slice(0, 60) }, emailRedirectTo: redirect },
    });
    if (error) {
      if (/already|exists|registered/i.test(error.message)) throw new BackendError('exists', error.message);
      if (/fetch/i.test(error.message)) throw new BackendError('network', error.message);
      throw new BackendError('invalid_state', error.message);
    }
    // with e-mail confirmation on, an existing address comes back as a user with no identities
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) throw new BackendError('exists');
    if (!data.session) return 'confirm_email';
    return (await this.getSession())!;
  }

  async signOut(): Promise<void> {
    await this.sb.auth.signOut();
  }

  // ── parent: child profile ────────────────────────────

  async getMyChild(): Promise<Child | null> {
    const uid = await this.userId();
    return this.select<Child | null>(this.sb.from('children').select('*').eq('parent_id', uid).maybeSingle());
  }

  async saveChild(input: ChildInput): Promise<Child> {
    return this.rpc<Child>('save_child', { p: input });
  }

  private clipOut = (c: VoiceClip): VoiceClip => ({ ...c, url: this.clipUrl(c.storage_path) });

  async listVoiceClips(childId: string): Promise<VoiceClip[]> {
    await this.userId();
    const rows = await this.select<VoiceClip[]>(this.sb.from('voice_clips').select('*').eq('child_id', childId).order('created_at'));
    return rows.map(this.clipOut);
  }

  async addVoiceClip(childId: string, blob: Blob, label: string, durationS: number): Promise<VoiceClip> {
    const type = blob.type || 'audio/webm';
    const path = `${childId}/${uuid()}.${extFor(type)}`;
    const up = await this.sb.storage.from(VOICE).upload(path, blob, { contentType: type.split(';')[0], upsert: false });
    if (up.error) throw toBackendError(up.error);
    try {
      const row = await this.rpc<VoiceClip>('add_voice_clip', { p_child: childId, p_label: label, p_path: path, p_duration: Math.round(durationS) });
      return this.clipOut(row);
    } catch (e) {
      await this.removeObjects(VOICE, [path]);
      throw e;
    }
  }

  async deleteVoiceClip(clipId: string): Promise<void> {
    const path = await this.rpc<string | null>('delete_voice_clip', { p_clip: clipId });
    await this.removeObjects(VOICE, [path]);
  }

  async getActiveTag(childId: string): Promise<Tag | null> {
    await this.userId();
    return this.select<Tag | null>(this.sb.from('tags').select('*').eq('child_id', childId).eq('active', true).maybeSingle());
  }

  async rotateTag(childId: string): Promise<Tag> {
    return this.rpc<Tag>('rotate_tag', { p_child: childId });
  }

  async listScans(childId: string): Promise<Scan[]> {
    await this.userId();
    const tags = await this.select<{ id: string }[]>(this.sb.from('tags').select('id').eq('child_id', childId));
    if (!tags.length) return [];
    return this.select<Scan[]>(
      this.sb
        .from('scans')
        .select('*')
        .in(
          'tag_id',
          tags.map((t) => t.id),
        )
        .order('created_at', { ascending: false })
        .limit(500),
    );
  }

  async listIncidents(childId: string): Promise<Incident[]> {
    await this.userId();
    return this.select<Incident[]>(this.sb.from('incidents').select('*').eq('child_id', childId).order('started_at', { ascending: false }).limit(200));
  }

  async clearHistory(childId: string): Promise<void> {
    await this.rpc('clear_history', { p_child: childId });
  }

  async deleteAllData(): Promise<void> {
    // the function returns the object paths first, so files go too
    const paths = await this.rpc<{ voice: string[]; photos: string[] }>('delete_all_data');
    await this.removeObjects(VOICE, paths.voice);
    await this.removeObjects(PHOTOS, paths.photos);
    this.fire('auth');
  }

  // ── parent: incidents ────────────────────────────────

  async getIncident(id: string): Promise<Incident | null> {
    const { data } = await this.sb.auth.getSession();
    if (!data.session) return null;
    return this.select<Incident | null>(this.sb.from('incidents').select('*').eq('id', id).maybeSingle());
  }

  async getActiveIncident(childId: string): Promise<Incident | null> {
    await this.userId();
    return this.select<Incident | null>(
      this.sb.from('incidents').select('*').eq('child_id', childId).in('status', ['finder_contact', 'lost']).order('started_at', { ascending: false }).limit(1).maybeSingle(),
    );
  }

  async listMessages(incidentId: string): Promise<Message[]> {
    await this.userId();
    return this.select<Message[]>(
      this.sb.from('messages').select('id, incident_id, sender, helper_id, body, kind, created_at').eq('incident_id', incidentId).order('seq'),
    );
  }

  async sendParentMessage(incidentId: string, body: string): Promise<void> {
    await this.rpc('send_parent_message', { p_incident: incidentId, p_body: body });
  }

  async requestVoice(incidentId: string): Promise<void> {
    await this.rpc('request_voice', { p_incident: incidentId });
  }

  async startLost(childId: string): Promise<Incident> {
    return this.rpc<Incident>('start_lost', { p_child: childId });
  }

  async updateLost(incidentId: string, form: LostForm): Promise<Incident> {
    let photo: 'keep' | 'set' | 'remove' = 'keep';
    let path: string | null = null;
    if (form.photo) {
      path = `${incidentId}/${uuid()}.jpg`;
      const up = await this.sb.storage.from(PHOTOS).upload(path, form.photo, { contentType: form.photo.type || 'image/jpeg', upsert: false });
      if (up.error) throw toBackendError(up.error);
      photo = 'set';
    } else if (form.photo === null) photo = 'remove';
    try {
      const r = await this.rpc<{ incident: Incident; old_photo: string | null }>('update_lost', {
        p_incident: incidentId,
        p_lat: form.last_seen_lat,
        p_lng: form.last_seen_lng,
        p_text: form.last_seen_text,
        p_minutes_ago: Math.round(form.minutes_ago),
        p_clothing: form.clothing_today,
        p_photo: photo,
        p_photo_path: path,
      });
      await this.removeObjects(PHOTOS, [r.old_photo]);
      return r.incident;
    } catch (e) {
      if (path) await this.removeObjects(PHOTOS, [path]);
      throw e;
    }
  }

  async markFound(incidentId: string): Promise<Incident> {
    const r = await this.rpc<{ incident: Incident; old_photo: string | null }>('mark_found', { p_incident: incidentId });
    // cleanup: the temporary photo is deleted the moment the child is found
    await this.removeObjects(PHOTOS, [r.old_photo]);
    return r.incident;
  }

  async inviteHelper(incidentId: string, priority: number[] = [0, 1, 2, 3, 4, 5]): Promise<Helper> {
    return this.rpc<Helper>('invite_helper', { p_incident: incidentId, p_priority: priority });
  }

  async listHelpers(incidentId: string): Promise<Helper[]> {
    await this.userId();
    return this.select<Helper[]>(this.sb.from('helpers').select('*').eq('incident_id', incidentId).order('created_at'));
  }

  async photoUrl(incident: Incident): Promise<string | null> {
    return this.photoPublicUrl(incident.temp_photo_path);
  }

  async escalate(incidentId: string): Promise<void> {
    await this.rpc('escalate', { p_incident: incidentId });
  }

  // ── public: finder ────────────────────────────────────

  async getPublicTag(token: string): Promise<PublicTag | null> {
    const r = await this.rpc<(Omit<PublicTag, 'voice_clips'> & { voice_clips: ClipJson[] }) | null>('get_public_tag', { p_token: token });
    if (!r) return null;
    return { ...r, voice_clips: this.publicClips(r.voice_clips) };
  }

  async findTagByCode(code: string): Promise<string | null> {
    const c = normalizeCode(code);
    if (!c) return null;
    return (await this.rpc<string | null>('tag_by_code', { p_code: c })) ?? null;
  }

  async logScan(token: string, fix: GeoFix | null): Promise<void> {
    await this.rpc('log_scan', { p_token: token, p_lat: fix?.lat ?? null, p_lng: fix?.lng ?? null, p_acc: fix?.accuracy_m ?? null, p_ua: shortUserAgent() });
  }

  async finderNotify(token: string, fix: GeoFix | null, placeText: string): Promise<FinderThread> {
    return this.rpc<FinderThread>('finder_notify', {
      p_token: token,
      p_lat: fix?.lat ?? null,
      p_lng: fix?.lng ?? null,
      p_acc: fix?.accuracy_m == null ? null : Math.round(fix.accuracy_m),
      p_place: placeText,
    });
  }

  async getFinderThread(token: string, incidentId: string): Promise<FinderThread | null> {
    return this.rpc<FinderThread | null>('get_finder_thread', { p_token: token, p_incident: incidentId });
  }

  async finderSend(token: string, incidentId: string, body: string, kind: Message['kind'] = 'text'): Promise<void> {
    await this.rpc('finder_send', { p_token: token, p_incident: incidentId, p_body: body, p_kind: kind });
  }

  async finderEscalate(token: string, incidentId: string): Promise<void> {
    await this.rpc('finder_escalate', { p_token: token, p_incident: incidentId });
  }

  // ── public: helper ────────────────────────────────────

  async getHelperView(linkToken: string): Promise<HelperView | null> {
    const r = await this.rpc<(Omit<HelperView, 'voice_clips'> & { voice_clips?: ClipJson[]; temp_photo_path?: string | null }) | null>('get_helper_view', {
      p_link: linkToken,
    });
    if (!r) return null;
    if (r.closed) return { closed: true };
    const { temp_photo_path, voice_clips, ...rest } = r;
    return { ...rest, temp_photo_url: this.photoPublicUrl(temp_photo_path), voice_clips: this.publicClips(voice_clips) };
  }

  async helperJoin(linkToken: string, name: string): Promise<void> {
    await this.rpc('helper_join', { p_link: linkToken, p_name: name });
  }

  async helperSetStatus(linkToken: string, status: HelperStatus): Promise<void> {
    await this.rpc('helper_set_status', { p_link: linkToken, p_status: status });
  }

  async helperFound(linkToken: string, fix: GeoFix | null): Promise<void> {
    await this.rpc('helper_found', {
      p_link: linkToken,
      p_lat: fix?.lat ?? null,
      p_lng: fix?.lng ?? null,
      p_acc: fix?.accuracy_m == null ? null : Math.round(fix.accuracy_m),
    });
  }

  async helperSend(linkToken: string, body: string): Promise<void> {
    await this.rpc('helper_send', { p_link: linkToken, p_body: body });
  }

  // ── realtime ─────────────────────────────────────────

  subscribe(topic: Topic, cb: () => void): () => void {
    let entry = this.channels.get(topic);
    if (!entry) {
      entry = { ch: null, cbs: new Set() };
      this.channels.set(topic, entry);
      if (topic !== 'auth') {
        const e = entry;
        e.ch = this.sb
          .channel(topic, { config: { broadcast: { self: false } } })
          .on('broadcast', { event: 'ping' }, () => e.cbs.forEach((f) => f()))
          .subscribe();
      }
    }
    entry.cbs.add(cb);
    return () => {
      const e = this.channels.get(topic);
      if (!e) return;
      e.cbs.delete(cb);
      if (e.cbs.size === 0) {
        if (e.ch) void this.sb.removeChannel(e.ch);
        this.channels.delete(topic);
      }
    };
  }

  // ── demo ─────────────────────────────────────────────

  async resetDemo(): Promise<void> {
    await this.rpc('reset_demo');
    // the presenter continues as the demo parent (Айгерім)
    const { data } = await this.sb.auth.getSession();
    if (data.session?.user.email !== DEMO_EMAIL) {
      const { error } = await this.sb.auth.signInWithPassword({ email: DEMO_EMAIL, password: DEMO_PASSWORD });
      if (error) throw new BackendError('unauthorized', error.message);
    }
    this.fire('auth');
  }
}

import type {
  BackendMode,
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

/**
 * The single data interface (section 2). The UI talks only to this via useBackend().
 * Two implementations: LocalBackend (localStorage + BroadcastChannel) and SupabaseBackend.
 * Public actions (finder/helper) are authorised by an unguessable token, never by login.
 */
export interface Backend {
  readonly mode: BackendMode;

  // ── auth ──────────────────────────────────────────────
  getSession(): Promise<Session | null>;
  signIn(email: string, password: string): Promise<Session>;
  signUp(email: string, password: string, displayName: string): Promise<Session | 'confirm_email'>;
  signOut(): Promise<void>;

  // ── parent: child profile ────────────────────────────
  getMyChild(): Promise<Child | null>;
  saveChild(input: ChildInput): Promise<Child>;
  listVoiceClips(childId: string): Promise<VoiceClip[]>;
  addVoiceClip(childId: string, blob: Blob, label: string, durationS: number): Promise<VoiceClip>;
  deleteVoiceClip(clipId: string): Promise<void>;
  getActiveTag(childId: string): Promise<Tag | null>;
  rotateTag(childId: string): Promise<Tag>;
  listScans(childId: string): Promise<Scan[]>;
  listIncidents(childId: string): Promise<Incident[]>;
  clearHistory(childId: string): Promise<void>;
  deleteAllData(): Promise<void>;

  // ── parent: incidents ────────────────────────────────
  getIncident(id: string): Promise<Incident | null>;
  getActiveIncident(childId: string): Promise<Incident | null>;
  listMessages(incidentId: string): Promise<Message[]>;
  sendParentMessage(incidentId: string, body: string): Promise<void>;
  requestVoice(incidentId: string): Promise<void>;
  startLost(childId: string): Promise<Incident>;
  updateLost(incidentId: string, form: LostForm): Promise<Incident>;
  markFound(incidentId: string): Promise<Incident>;
  /** priority: sector order from the water ranking (sectors with water first) */
  inviteHelper(incidentId: string, priority?: number[]): Promise<Helper>;
  listHelpers(incidentId: string): Promise<Helper[]>;
  photoUrl(incident: Incident): Promise<string | null>;
  /** sets escalate102 (called by the finder's countdown or the demo fast-forward) */
  escalate(incidentId: string): Promise<void>;

  // ── public: finder (by tag token) ────────────────────
  getPublicTag(token: string): Promise<PublicTag | null>;
  /** backup code → public token of an active tag (nothing else) */
  findTagByCode(code: string): Promise<string | null>;
  logScan(token: string, fix: GeoFix | null): Promise<void>;
  finderNotify(token: string, fix: GeoFix | null, placeText: string): Promise<FinderThread>;
  getFinderThread(token: string, incidentId: string): Promise<FinderThread | null>;
  finderSend(token: string, incidentId: string, body: string, kind?: Message['kind']): Promise<void>;
  finderEscalate(token: string, incidentId: string): Promise<void>;

  // ── public: helper (by link token) ───────────────────
  getHelperView(linkToken: string): Promise<HelperView | null>;
  helperJoin(linkToken: string, name: string): Promise<void>;
  helperSetStatus(linkToken: string, status: HelperStatus): Promise<void>;
  helperFound(linkToken: string, fix: GeoFix | null): Promise<void>;
  helperSend(linkToken: string, body: string): Promise<void>;

  // ── realtime ─────────────────────────────────────────
  subscribe(topic: Topic, cb: () => void): () => void;

  // ── demo ─────────────────────────────────────────────
  resetDemo(): Promise<void>;
}

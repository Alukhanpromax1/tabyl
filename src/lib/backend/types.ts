/** Domain model (section 2). No surname, address, diagnosis or permanent photo anywhere. */

export type Speaks = 'no' | 'few_words' | 'yes';
export type Responds = 'yes' | 'no' | 'sometimes';
export type IncidentStatus = 'finder_contact' | 'lost' | 'found' | 'closed';
export type Sender = 'parent' | 'finder' | 'helper' | 'system';
export type MessageKind = 'text' | 'location' | 'voice_played' | 'card';
export type HelperStatus = 'invited' | 'searching' | 'checked';
export type Lang = 'kk' | 'ru';

export interface Profile {
  id: string;
  display_name: string;
  lang: Lang;
  created_at: string;
}

export interface Child {
  id: string;
  parent_id: string;
  first_name: string;
  age: number;
  speaks: Speaks;
  responds_to_name: Responds;
  fears: string[];
  calms: string[];
  attractions: string[];
  /** parent's note for the finder, per language (either may be empty; the finder falls back to the other) */
  notes_for_finder_kk: string;
  notes_for_finder_ru: string;
  created_at: string;
}

export type ChildInput = Omit<Child, 'id' | 'parent_id' | 'created_at'>;

export interface VoiceClip {
  id: string;
  child_id: string;
  label: string;
  storage_path: string;
  duration_s: number;
  /** resolved, playable URL (data:, blob:, signed URL or bundled demo file) */
  url?: string;
  /** true for the generated demo tones — the UI asks the parent to re-record */
  placeholder?: boolean;
}

export interface Tag {
  id: string;
  child_id: string;
  public_token: string;
  /** 6-symbol backup code (typed on the landing when a QR does not scan) */
  short_code: string;
  active: boolean;
  created_at: string;
  revoked_at: string | null;
}

export interface Scan {
  id: string;
  tag_id: string;
  created_at: string;
  lat: number | null;
  lng: number | null;
  accuracy_m: number | null;
  user_agent_short: string;
}

export interface Incident {
  id: string;
  child_id: string;
  status: IncidentStatus;
  started_at: string;
  closed_at: string | null;
  last_seen_lat: number | null;
  last_seen_lng: number | null;
  last_seen_text: string;
  last_seen_at: string | null;
  clothing_today: string;
  temp_photo_path: string | null;
  /** finder side */
  finder_lat: number | null;
  finder_lng: number | null;
  finder_accuracy_m: number | null;
  finder_place_text: string;
  finder_contact_at: string | null;
  parent_replied_at: string | null;
  escalate102: boolean;
  voice_requested_at: string | null;
  lost_at: string | null;
  found_at: string | null;
  /** written on close: { duration_min, scans, helpers } */
  summary: IncidentSummary | null;
}

export interface IncidentSummary {
  duration_min: number;
  scans: number;
  helpers: number;
  outcome: 'found';
}

export interface Message {
  id: string;
  incident_id: string;
  sender: Sender;
  helper_id: string | null;
  /**
   * Plain text, or a structured token rendered through i18n so both languages work:
   *   "qr:<key>"  quick reply (finder.qr_<key> / incident.<key>)
   *   "sys:<key>|<json params>" system line (sys.<key>)
   *   kind = 'location': JSON {lat,lng,acc} or {text}
   */
  body: string;
  kind: MessageKind;
  created_at: string;
}

export interface Helper {
  id: string;
  incident_id: string;
  name: string;
  sector_index: number;
  link_token: string;
  status: HelperStatus;
  joined_at: string | null;
  created_at: string;
}

/** What the public finder page may see — nothing else (get_public_tag). */
export interface PublicTag {
  first_name: string;
  age: number;
  speaks: Speaks;
  responds_to_name: Responds;
  fears: string[];
  calms: string[];
  attractions: string[];
  /** parent's note for the finder, per language (either may be empty; the finder falls back to the other) */
  notes_for_finder_kk: string;
  notes_for_finder_ru: string;
  voice_clips: { id: string; label: string; url: string; duration_s: number; placeholder?: boolean }[];
  incident_active: boolean;
  active: boolean;
}

/** Finder's view of their own conversation with the family. */
export interface FinderThread {
  incident_id: string;
  status: IncidentStatus;
  finder_contact_at: string | null;
  parent_replied_at: string | null;
  escalate102: boolean;
  voice_requested_at: string | null;
  messages: Message[];
}

/** Helper's view: only their sector and what they need. Empty once closed. */
export interface HelperView {
  closed: boolean;
  helper?: Pick<Helper, 'id' | 'name' | 'sector_index' | 'status'>;
  child?: Pick<Child, 'first_name' | 'age' | 'speaks' | 'responds_to_name' | 'attractions'>;
  clothing_today?: string;
  last_seen?: { lat: number; lng: number; text: string; at: string | null } | null;
  temp_photo_url?: string | null;
  voice_clips?: PublicTag['voice_clips'];
  messages?: Message[];
}

export interface LostForm {
  last_seen_lat: number | null;
  last_seen_lng: number | null;
  last_seen_text: string;
  minutes_ago: number;
  clothing_today: string;
  photo?: Blob | null;
}

export interface Session {
  user_id: string;
  email: string;
  display_name: string;
}

export interface GeoFix {
  lat: number;
  lng: number;
  accuracy_m: number | null;
}

export type BackendMode = 'local' | 'supabase';

/** Topics a client can subscribe to; any change publishes a ping and listeners refetch. */
export type Topic = `child:${string}` | `incident:${string}` | `tag:${string}` | `helper:${string}` | 'auth';

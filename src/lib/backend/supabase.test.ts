import { describe, expect, it } from 'vitest';
import { normalize, toBackendError } from './SupabaseBackend';
import { BackendError } from './errors';

describe('SupabaseBackend helpers', () => {
  it('maps Postgres function errors to the app error codes', () => {
    expect(toBackendError({ message: 'not_found', code: 'P0002' }).code).toBe('not_found');
    expect(toBackendError({ message: 'invalid_state' }).code).toBe('invalid_state');
    expect(toBackendError({ message: 'forbidden', code: '42501' }).code).toBe('forbidden');
    expect(toBackendError({ message: 'permission denied for table children', code: '42501' }).code).toBe('forbidden');
    expect(toBackendError({ message: 'TypeError: Failed to fetch' }).code).toBe('network');
    const own = new BackendError('exists');
    expect(toBackendError(own)).toBe(own);
  });

  it('normalises Postgres timestamps to the ISO format LocalBackend uses', () => {
    const row = normalize({
      created_at: '2026-12-07T12:14:26.683776+00:00',
      at: '2026-12-07T17:14:26+05:00',
      body: '{"lat":42.3}',
      nested: [{ found_at: '2026-12-07T12:00:00+00:00' }],
      n: 3,
      none: null,
    });
    expect(row.created_at).toBe('2026-12-07T12:14:26.683Z');
    expect(row.at).toBe('2026-12-07T12:14:26.000Z');
    expect(row.body).toBe('{"lat":42.3}');
    expect(row.nested[0].found_at).toBe('2026-12-07T12:00:00.000Z');
    expect(row.n).toBe(3);
    expect(row.none).toBeNull();
    // ISO strings still sort the same way as the times they encode
    const a = normalize('2026-12-07T12:00:00.5+00:00');
    const b = normalize('2026-12-07T12:00:00.25+00:00');
    expect(b.localeCompare(a)).toBeLessThan(0);
  });
});

// ── contract: every RPC the client sends exists in supabase/schema.sql with the same parameters ──

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SupabaseBackend } from './SupabaseBackend';

const SQL = readFileSync(resolve(__dirname, '../../../supabase/schema.sql'), 'utf8');

function sqlFunctions() {
  const out = new Map<string, { params: string[]; required: string[] }>();
  for (const m of SQL.matchAll(/create or replace function public\.(\w+)\(([^)]*)\)/g)) {
    // split on top-level commas only ("default array[0,1,2]" stays whole)
    const parts: string[] = [];
    let depth = 0;
    let cur = '';
    for (const ch of m[2]) {
      if (ch === '[') depth++;
      if (ch === ']') depth--;
      if (ch === ',' && depth === 0) {
        parts.push(cur.trim());
        cur = '';
      } else cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());
    out.set(m[1], {
      params: parts.map((x) => x.split(/\s+/)[0]),
      required: parts.filter((x) => !/\bdefault\b/.test(x)).map((x) => x.split(/\s+/)[0]),
    });
  }
  return out;
}

function grantedTo(role: 'anon' | 'authenticated') {
  const names = new Set<string>();
  for (const m of SQL.matchAll(/grant execute on function([\s\S]*?)\bto ([\w, ]+);/g)) {
    if (!m[2].split(',').map((x) => x.trim()).includes(role)) continue;
    for (const f of m[1].matchAll(/public\.(\w+)\(/g)) names.add(f[1]);
  }
  return names;
}

const CANNED: Record<string, unknown> = {
  get_public_tag: { active: true, first_name: 'А', voice_clips: [{ id: '1', label: 'x', storage_path: 'demo:sounds/voice-1.wav', duration_s: 3 }] },
  get_helper_view: { closed: false, temp_photo_path: 'abc/p.jpg', voice_clips: [] },
  update_lost: { incident: { id: 'i' }, old_photo: null },
  mark_found: { incident: { id: 'i' }, old_photo: 'i/old.jpg' },
  delete_all_data: { voice: ['c/v.webm'], photos: [] },
  finder_notify: { incident_id: 'i', messages: [] },
  add_voice_clip: { id: 'v', child_id: 'c', label: 'label', storage_path: 'c/v.webm', duration_s: 3 },
};

describe('SupabaseBackend ↔ schema.sql contract', () => {
  it('calls only functions that exist, with matching parameter names and grants', async () => {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    const storage: string[] = [];
    const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input);
      const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json' } });
      const rpc = url.match(/\/rest\/v1\/rpc\/(\w+)/);
      if (rpc) {
        calls.push({ fn: rpc[1], args: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {} });
        return json(CANNED[rpc[1]] ?? null);
      }
      if (url.includes('/storage/v1/')) {
        storage.push(`${init?.method ?? 'GET'} ${url.split('/storage/v1/')[1]}`);
        return json({ Key: 'ok' });
      }
      return json({ error: 'not used' }, 400);
    }) as typeof fetch;

    const b = new SupabaseBackend('https://example.supabase.co', 'anon-key', fakeFetch);
    const child = { first_name: 'А', age: 7, speaks: 'no', responds_to_name: 'no', fears: [], calms: [], attractions: [], notes_for_finder_kk: '', notes_for_finder_ru: '' } as const;
    const fix = { lat: 42.3, lng: 69.6, accuracy_m: 12.6 };
    const tok = 'Tb7kQ2xV9pLw4rTz8bNc3a';
    const inc = '00000000-0000-4000-8000-000000000001';

    // parent
    await b.saveChild({ ...child, fears: [], calms: [], attractions: [] });
    await b.addVoiceClip('c', new Blob(['x'], { type: 'audio/webm;codecs=opus' }), 'label', 3.4);
    await b.deleteVoiceClip('clip');
    await b.rotateTag('c');
    await b.clearHistory('c');
    await b.deleteAllData();
    await b.sendParentMessage(inc, 'qr:coming');
    await b.requestVoice(inc);
    await b.startLost('c');
    await b.updateLost(inc, { last_seen_lat: 1, last_seen_lng: 2, last_seen_text: 't', minutes_ago: 10, clothing_today: 'c', photo: new Blob(['x'], { type: 'image/jpeg' }) });
    await b.markFound(inc);
    await b.inviteHelper(inc, [3, 1, 0, 2, 4, 5]);
    await b.escalate(inc);
    // public
    const tag = await b.getPublicTag(tok);
    await b.findTagByCode('q7k-2xa');
    await b.logScan(tok, fix);
    await b.finderNotify(tok, fix, 'фонтан');
    await b.getFinderThread(tok, inc);
    await b.finderSend(tok, inc, 'voice', 'voice_played');
    await b.finderEscalate(tok, inc);
    const hv = await b.getHelperView('L');
    await b.helperJoin('L', 'Ерлан');
    await b.helperSetStatus('L', 'checked');
    await b.helperFound('L', null);
    await b.helperSend('L', 'сәлем');

    const fns = sqlFunctions();
    const anon = grantedTo('anon');
    const authed = grantedTo('authenticated');
    const PUBLIC = /^(get_public_tag|tag_by_code|log_scan|finder_|get_finder_thread|get_helper_view|helper_)/;
    expect(calls.length).toBe(25);
    // the backup code is normalised before it leaves the device
    expect(calls.find((c) => c.fn === 'tag_by_code')!.args.p_code).toBe('Q7K2XA');
    for (const c of calls) {
      const f = fns.get(c.fn);
      expect(f, `function ${c.fn} missing from schema.sql`).toBeDefined();
      for (const k of Object.keys(c.args)) expect(f!.params, `${c.fn}(${k})`).toContain(k);
      for (const r of f!.required) expect(Object.keys(c.args), `${c.fn} needs ${r}`).toContain(r);
      expect(authed.has(c.fn), `${c.fn} granted to authenticated`).toBe(true);
      expect(anon.has(c.fn), `${c.fn}: anon grant`).toBe(PUBLIC.test(c.fn));
    }
    // accuracy is an int column; the client rounds
    expect(calls.find((c) => c.fn === 'finder_notify')!.args.p_acc).toBe(13);
    // demo clips resolve to the bundled files, real paths to the storage URL
    expect(tag!.voice_clips[0].url).toBe('sounds/voice-1.wav');
    expect(hv!.temp_photo_url).toBe('https://example.supabase.co/storage/v1/object/public/temp-photos/abc/p.jpg');
    // uploads land in the owner's folder; found deletes the temp photo; delete-all removes files
    expect(storage.some((s) => /^POST object\/voice\/c\/[0-9a-f-]{36}\.webm$/.test(s))).toBe(true);
    expect(storage.some((s) => new RegExp(`^POST object/temp-photos/${inc}/[0-9a-f-]{36}\\.jpg$`).test(s))).toBe(true);
    expect(storage.filter((s) => s.startsWith('DELETE')).length).toBe(2);
  });

  it('keeps every table closed to anon and RLS on', () => {
    const tables = [...SQL.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
    expect(tables.length).toBe(8);
    for (const t of tables) expect(new RegExp(`alter table public\\.${t}\\s+enable row level security`).test(SQL), t).toBe(true);
    expect(SQL).toMatch(/revoke all on public\.profiles, public\.children[\s\S]*from anon, authenticated;/);
    // no column for surname, address, school, phone, diagnosis or a permanent photo
    expect(SQL).not.toMatch(/\b(surname|last_name|address|school|phone|diagnos\w*|autism)\b\s+(text|varchar)/i);
  });
});

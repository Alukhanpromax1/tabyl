import { describe, expect, it } from 'vitest';
import { LocalBackend } from './LocalBackend';
import { MemoryStorage } from './memoryStorage';
import { DEMO_EMAIL, DEMO_PASSWORD, DEMO_TOKEN } from '../../data/demo';
import { isBackendError } from './errors';

async function demo() {
  const b = new LocalBackend(new MemoryStorage());
  await b.signIn(DEMO_EMAIL, DEMO_PASSWORD);
  const child = (await b.getMyChild())!;
  return { b, child };
}

describe('LocalBackend — seed & auth', () => {
  it('seeds the fictional demo family with a fixed tag token', async () => {
    const { b, child } = await demo();
    expect(child.first_name).toBe('Айсұлтан');
    expect((await b.getActiveTag(child.id))!.public_token).toBe(DEMO_TOKEN);
    expect(await b.listVoiceClips(child.id)).toHaveLength(2);
  });
  it('rejects a wrong password and duplicate sign-up', async () => {
    const b = new LocalBackend(new MemoryStorage());
    await expect(b.signIn(DEMO_EMAIL, 'nope-nope')).rejects.toSatisfy((e) => isBackendError(e, 'wrong_credentials'));
    await expect(b.signUp(DEMO_EMAIL, 'whatever1', 'X')).rejects.toSatisfy((e) => isBackendError(e, 'exists'));
  });
  it('a new parent gets a fresh random tag when saving the child', async () => {
    const b = new LocalBackend(new MemoryStorage());
    await b.signUp('new@example.kz', 'password1', 'Ата-ана');
    const c = await b.saveChild({
      first_name: 'Әлия Тегі',
      age: 30,
      speaks: 'few_words',
      responds_to_name: 'sometimes',
      fears: [],
      calms: [],
      attractions: ['attr_water'],
      notes_for_finder_kk: '',
      notes_for_finder_ru: '',
    });
    expect(c.first_name).toBe('Әлия'); // first name only — surname dropped
    expect(c.age).toBe(17); // clamped 2–17
    const tag = (await b.getActiveTag(c.id))!;
    expect(tag.public_token).toHaveLength(22);
    expect(tag.public_token).not.toBe(DEMO_TOKEN);
  });
});

describe('LocalBackend — public finder page sees only the allowed fields', () => {
  it('get_public_tag returns no parent/contact data', async () => {
    const { b } = await demo();
    const p = (await b.getPublicTag(DEMO_TOKEN))!;
    expect(Object.keys(p).sort()).toEqual(
      ['active', 'age', 'attractions', 'calms', 'fears', 'first_name', 'incident_active', 'notes_for_finder_kk', 'notes_for_finder_ru', 'responds_to_name', 'speaks', 'voice_clips'].sort(),
    );
    const json = JSON.stringify(p);
    expect(json).not.toContain(DEMO_EMAIL);
    expect(json).not.toContain('parent_id');
    expect(await b.getPublicTag('nope')).toBeNull();
  });
});

describe('LocalBackend — full incident flow', () => {
  it('scan → notify → chat → escalate → lost → helper → found → cleanup', async () => {
    const { b, child } = await demo();
    let pings = 0;
    const off = b.subscribe(`child:${child.id}`, () => pings++);

    await b.logScan(DEMO_TOKEN, null);
    expect(await b.listScans(child.id)).toHaveLength(1);

    const thread = await b.finderNotify(DEMO_TOKEN, { lat: 42.32, lng: 69.589, accuracy_m: 12 }, '');
    expect(thread.status).toBe('finder_contact');
    const inc = (await b.getActiveIncident(child.id))!;
    expect(inc.finder_lat).toBe(42.32);
    expect((await b.listScans(child.id))[0].lat).toBe(42.32); // scan got the location

    await b.finderSend(DEMO_TOKEN, inc.id, 'qr:with_me');
    await b.finderEscalate(DEMO_TOKEN, inc.id);
    expect((await b.getIncident(inc.id))!.escalate102).toBe(true);

    await b.sendParentMessage(inc.id, 'qr:coming');
    const t2 = (await b.getFinderThread(DEMO_TOKEN, inc.id))!;
    expect(t2.parent_replied_at).not.toBeNull();
    expect(t2.messages.some((m) => m.sender === 'parent' && m.body === 'qr:coming')).toBe(true);

    const lost = await b.startLost(child.id);
    expect(lost.id).toBe(inc.id);
    expect(lost.status).toBe('lost');
    await b.updateLost(inc.id, {
      last_seen_lat: 42.3195,
      last_seen_lng: 69.5925,
      last_seen_text: 'аялдама',
      minutes_ago: 10,
      clothing_today: 'көк күртеше',
      photo: new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' }),
    });
    const withPhoto = (await b.getIncident(inc.id))!;
    expect(withPhoto.temp_photo_path).toMatch(/^temp\//);
    expect(await b.photoUrl(withPhoto)).toMatch(/^data:image\/jpeg;base64,/);

    const h1 = await b.inviteHelper(inc.id, [3, 0, 1, 2, 4, 5]);
    const h2 = await b.inviteHelper(inc.id, [3, 0, 1, 2, 4, 5]);
    expect([h1.sector_index, h2.sector_index]).toEqual([3, 0]);
    await b.helperJoin(h1.link_token, 'Ерлан (көрші)');
    const hv = (await b.getHelperView(h1.link_token))!;
    expect(hv.closed).toBe(false);
    expect(hv.helper!.sector_index).toBe(3);
    expect(hv.temp_photo_url).toMatch(/^data:/);
    await b.helperSetStatus(h1.link_token, 'checked');
    await b.helperFound(h1.link_token, { lat: 42.321, lng: 69.59, accuracy_m: 9 });
    expect((await b.getIncident(inc.id))!.status).toBe('lost'); // parent confirms

    const closed = await b.markFound(inc.id);
    expect(closed.status).toBe('closed');
    expect(closed.temp_photo_path).toBeNull();
    expect(closed.summary).toMatchObject({ outcome: 'found', helpers: 1 });
    expect(await b.getHelperView(h1.link_token)).toEqual({ closed: true }); // no data after close
    expect((await b.getFinderThread(DEMO_TOKEN, inc.id))!.messages).toEqual([]);
    await expect(b.helperSend(h1.link_token, 'hi')).rejects.toSatisfy((e) => isBackendError(e, 'invalid_state'));
    expect(await b.getActiveIncident(child.id)).toBeNull();
    expect(pings).toBeGreaterThan(5);
    off();
  });

  it('rotating the tag kills the old QR', async () => {
    const { b, child } = await demo();
    const t = await b.rotateTag(child.id);
    expect(t.public_token).not.toBe(DEMO_TOKEN);
    expect((await b.getPublicTag(DEMO_TOKEN))!.active).toBe(false);
    expect((await b.getPublicTag(DEMO_TOKEN))!.first_name).toBe('');
    await expect(b.logScan(DEMO_TOKEN, null)).rejects.toSatisfy((e) => isBackendError(e, 'not_found'));
    await b.resetDemo();
    expect((await b.getPublicTag(DEMO_TOKEN))!.active).toBe(true);
  });

  it('delete all data removes the child, tag and history', async () => {
    const { b, child } = await demo();
    await b.logScan(DEMO_TOKEN, null);
    await b.deleteAllData();
    expect(await b.getMyChild()).toBeNull();
    expect((await b.getPublicTag(DEMO_TOKEN)) ?? null).toBeNull();
    void child;
  });
});

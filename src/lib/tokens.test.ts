import { describe, expect, it } from 'vitest';
import { isPublicToken, randomToken, uuid } from './tokens';

describe('token generation', () => {
  it('makes 22-char URL-safe tokens', () => {
    for (let i = 0; i < 200; i++) {
      const t = randomToken();
      expect(t).toHaveLength(22);
      expect(isPublicToken(t)).toBe(true);
    }
  });
  it('does not repeat (≈131 bits of entropy)', () => {
    const set = new Set(Array.from({ length: 5000 }, () => randomToken()));
    expect(set.size).toBe(5000);
  });
  it('never contains a child name', () => {
    // tokens are random, not derived from data; spot-check the obvious
    expect(randomToken()).not.toMatch(/aisultan/i);
  });
  it('uuid v4 shape', () => {
    expect(uuid()).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

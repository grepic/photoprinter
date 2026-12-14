import { mkdtempSync } from 'fs';
import { tmpdir } from 'os';
import * as path from 'path';
import { createStorage, normaliseKey, signFileUrl, verifyFileUrl } from './storage';

describe('local storage', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'snapprint-'));
  const storage = createStorage({ STORAGE_PROVIDER: 'local', LOCAL_STORAGE_DIR: dir, FILE_URL_SECRET: 'x'.repeat(32) });

  it('stores, reads and deletes files', async () => {
    await storage.put('images/u/a.jpg', Buffer.from('hello'), 'image/jpeg');
    expect(await storage.exists('images/u/a.jpg')).toBe(true);
    expect((await storage.get('images/u/a.jpg')).toString()).toBe('hello');
    await storage.delete('images/u/a.jpg');
    expect(await storage.exists('images/u/a.jpg')).toBe(false);
  });

  it('signs links that expire', async () => {
    const url = new URL(await storage.signedGetUrl('images/u/a.jpg', 60));
    const exp = Number(url.searchParams.get('exp'));
    expect(verifyFileUrl('x'.repeat(32), 'images/u/a.jpg', exp, url.searchParams.get('sig') as string)).toBe(true);
    expect(verifyFileUrl('x'.repeat(32), 'images/u/b.jpg', exp, url.searchParams.get('sig') as string)).toBe(false);
    const past = Math.floor(Date.now() / 1000) - 1;
    expect(verifyFileUrl('s', 'k', past, signFileUrl('s', 'k', past))).toBe(false);
  });

  it('rejects path traversal', () => {
    expect(() => normaliseKey('../etc/passwd')).toThrow();
    expect(() => normaliseKey('/abs')).toThrow();
    expect(() => normaliseKey('a/../../b')).toThrow();
    expect(normaliseKey('images/u/a.jpg')).toBe('images/u/a.jpg');
  });
});

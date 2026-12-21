import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildSync } from 'esbuild';

// Mock window.localStorage in Node
const store = new Map();
globalThis.window = {
  localStorage: {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  },
};

const authBundle = path.resolve('node_modules/.tmp/test_bundle_auth.mjs');
const storageBundle = path.resolve('node_modules/.tmp/test_bundle_storage.mjs');
fs.mkdirSync(path.dirname(authBundle), { recursive: true });

buildSync({
  entryPoints: [path.resolve('src/utils/auth.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: authBundle,
});
buildSync({
  entryPoints: [path.resolve('src/utils/storage.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: storageBundle,
});

const auth = await import(`file:///${authBundle.replace(/\\/g, '/')}`);
const storage = await import(`file:///${storageBundle.replace(/\\/g, '/')}`);

// 1. Register with username === password (explicitly allowed!)
const r1 = auth.registerAccount({
  username: 'quyen',
  password: 'quyen',
  confirmPassword: 'quyen',
  recoveryHint: 'HaNoi',
});
assert.equal(r1.ok, true, 'password === username must succeed');
assert.equal(auth.getCurrentUser()?.username, 'quyen');

// 2. Register with 1-character password (no complexity rules!)
const r2 = auth.registerAccount({
  username: 'a',
  password: '1',
  confirmPassword: '1',
});
assert.equal(r2.ok, true, '1-char password must succeed');

// 3. Duplicate username rejected (case-insensitive)
const rDup = auth.registerAccount({
  username: 'QUYEN',
  password: 'xyz',
  confirmPassword: 'xyz',
});
assert.equal(rDup.ok, false, 'duplicate username must fail');

// 4. Logout & Login with matching/wrong password
auth.logoutAccount();
assert.equal(auth.getCurrentUser(), null);

const badLogin = auth.loginAccount({ username: 'quyen', password: 'wrong' });
assert.equal(badLogin.ok, false, 'wrong password must fail');

const goodLogin = auth.loginAccount({ username: 'Quyen', password: 'quyen' });
assert.equal(goodLogin.ok, true, 'correct password (equal to username) must succeed');

// 5. Forgot password with matching hint & wrong hint
const fInfo = auth.findAccountByUsername('quyen');
assert.equal(fInfo.exists, true);
assert.equal(fInfo.hasRecoveryHint, true);

const fWrongHint = auth.resetAccountPassword({
  username: 'quyen',
  recoveryHint: 'sai',
  newPassword: '1',
  confirmPassword: '1',
});
assert.equal(fWrongHint.ok, false, 'wrong hint must fail when not bypassing');

const fRightHint = auth.resetAccountPassword({
  username: 'quyen',
  recoveryHint: 'hanoi',
  newPassword: '1',
  confirmPassword: '1',
});
assert.equal(fRightHint.ok, true, 'reset to 1-char password with case-insensitive hint must succeed');

// Login with new 1-char password
assert.equal(auth.loginAccount({ username: 'quyen', password: '1' }).ok, true);
assert.equal(auth.loginAccount({ username: 'quyen', password: 'quyen' }).ok, false);

// 6. Forgot password without hint (account 'a') resetting to password === username
const fNoHint = auth.resetAccountPassword({
  username: 'a',
  newPassword: 'a',
  confirmPassword: 'a',
});
assert.equal(fNoHint.ok, true, 'account without hint can reset directly to password === username');
assert.equal(auth.loginAccount({ username: 'a', password: 'a' }).ok, true);

// 7. Forgot password bypass hint fallback
const rHint2 = auth.registerAccount({
  username: 'bob',
  password: 'bob',
  confirmPassword: 'bob',
  recoveryHint: 'secret',
});
assert.equal(rHint2.ok, true);
const fBypass = auth.resetAccountPassword({
  username: 'bob',
  newPassword: 'b',
  confirmPassword: 'b',
  bypassHint: true,
});
assert.equal(fBypass.ok, true, 'bypass hint reset must succeed');
assert.equal(auth.loginAccount({ username: 'bob', password: 'b' }).ok, true);

// 8. Per-user storage isolation (guest vs quyen vs a)
const guestState = storage.createEmptyState();
guestState.nextExamNumber = 3;
storage.saveAppState(guestState, null);

const quyenState = storage.createEmptyState();
quyenState.nextExamNumber = 7;
storage.saveAppState(quyenState, 'quyen');

const aState = storage.createEmptyState();
aState.nextExamNumber = 2;
storage.saveAppState(aState, 'a');

assert.equal(storage.loadAppState(null).nextExamNumber, 3);
assert.equal(storage.loadAppState('quyen').nextExamNumber, 7);
assert.equal(storage.loadAppState('a').nextExamNumber, 2);
assert.equal(storage.hasAnyProgress(storage.createEmptyState()), false);

// 9. SHA-256 known test vector
assert.equal(
  auth.sha256Hex('abc'),
  'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  'SHA-256 test vector must match standard',
);

console.log('PASS Auth Tests: registration (password===username, 1-char), login, duplicate check, forgot/reset (hint + no-hint + bypass), SHA-256 vector, and per-user storage isolation all verified.');

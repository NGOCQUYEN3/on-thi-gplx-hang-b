import type { AuthResult, AuthSession, UserAccount } from '../types/gplx';

const ACCOUNTS_KEY = 'gplx_hang_b_bca_accounts_v1';
const SESSION_KEY = 'gplx_hang_b_bca_session_v1';

/**
 * Pure-JS SHA-256 returning lowercase hex.
 * Works identically on HTTPS, HTTP localhost, and mobile browsers without crypto.subtle restrictions.
 */
export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ]);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const hi = Math.floor(bitLen / 0x100000000);
  const lo = bitLen >>> 0;
  view.setUint32(paddedLen - 8, hi, false);
  view.setUint32(paddedLen - 4, lo, false);

  const w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((x) => x.toString(16).padStart(8, '0'))
    .join('');
}

function makeSalt(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${ts}-${rand}`;
}

function hashSecret(salt: string, secret: string): string {
  return sha256Hex(`${salt}::gplx_bca_v1::${secret}`);
}

export function normalizeUsernameKey(username: string): string {
  return username.trim().toLowerCase();
}

export function loadAccounts(): Record<string, UserAccount> {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, UserAccount>;
  } catch {
    return {};
  }
}

export function saveAccounts(accounts: Record<string, UserAccount>): void {
  try {
    window.localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getCurrentSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthSession>;
    if (!parsed || typeof parsed.usernameKey !== 'string' || !parsed.usernameKey) return null;
    return {
      usernameKey: parsed.usernameKey,
      loggedInAt: parsed.loggedInAt ?? new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function saveSession(session: AuthSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
    } else {
      window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}

export function getCurrentUser(): UserAccount | null {
  const session = getCurrentSession();
  if (!session) return null;
  const accounts = loadAccounts();
  return accounts[session.usernameKey] ?? null;
}

/**
 * Registers a new local account.
 * Password rules: ONLY require non-empty password & matching confirmation.
 * Explicitly allows password === username and imposes NO length or character restrictions.
 */
export function registerAccount(params: {
  username: string;
  password: string;
  confirmPassword: string;
  recoveryHint?: string;
}): AuthResult {
  const cleanName = params.username.trim();
  if (!cleanName) {
    return { ok: false, error: 'Vui lòng nhập tên đăng nhập.' };
  }
  if (params.password.length === 0) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu.' };
  }
  if (params.password !== params.confirmPassword) {
    return { ok: false, error: 'Mật khẩu xác nhận không khớp.' };
  }

  const key = normalizeUsernameKey(cleanName);
  const accounts = loadAccounts();
  if (accounts[key]) {
    return { ok: false, error: 'Tên đăng nhập này đã tồn tại. Vui lòng chọn tên khác.' };
  }

  const salt = makeSalt();
  const hintClean = (params.recoveryHint ?? '').trim().toLowerCase();
  const now = new Date().toISOString();

  const user: UserAccount = {
    usernameKey: key,
    username: cleanName,
    salt,
    passwordHash: hashSecret(salt, params.password),
    recoveryHintHash: hintClean ? hashSecret(salt, hintClean) : null,
    hasRecoveryHint: Boolean(hintClean),
    createdAt: now,
    updatedAt: now,
  };

  accounts[key] = user;
  saveAccounts(accounts);
  saveSession({ usernameKey: key, loggedInAt: now });

  return { ok: true, user };
}

export function loginAccount(params: { username: string; password: string }): AuthResult {
  const key = normalizeUsernameKey(params.username);
  if (!key) {
    return { ok: false, error: 'Vui lòng nhập tên đăng nhập.' };
  }
  if (params.password.length === 0) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu.' };
  }

  const accounts = loadAccounts();
  const user = accounts[key];
  if (!user) {
    return { ok: false, error: 'Không tìm thấy tài khoản này trên thiết bị.' };
  }

  const expected = hashSecret(user.salt, params.password);
  if (expected !== user.passwordHash) {
    return { ok: false, error: 'Mật khẩu không đúng. Vui lòng thử lại hoặc dùng Quên mật khẩu.' };
  }

  saveSession({ usernameKey: key, loggedInAt: new Date().toISOString() });
  return { ok: true, user };
}

export function findAccountByUsername(username: string): {
  exists: boolean;
  hasRecoveryHint: boolean;
  username: string;
} {
  const key = normalizeUsernameKey(username);
  if (!key) return { exists: false, hasRecoveryHint: false, username: '' };
  const accounts = loadAccounts();
  const user = accounts[key];
  if (!user) return { exists: false, hasRecoveryHint: false, username: username.trim() };
  return {
    exists: true,
    hasRecoveryHint: Boolean(user.hasRecoveryHint && user.recoveryHintHash),
    username: user.username,
  };
}

/**
 * Resets password for an existing account (still NO complexity rules; allows password === username).
 */
export function resetAccountPassword(params: {
  username: string;
  newPassword: string;
  confirmPassword: string;
  recoveryHint?: string;
  bypassHint?: boolean;
}): AuthResult {
  const key = normalizeUsernameKey(params.username);
  if (!key) {
    return { ok: false, error: 'Vui lòng nhập tên đăng nhập.' };
  }
  const accounts = loadAccounts();
  const user = accounts[key];
  if (!user) {
    return { ok: false, error: 'Không tìm thấy tài khoản này trên thiết bị.' };
  }

  if (user.hasRecoveryHint && user.recoveryHintHash && !params.bypassHint) {
    const hintInput = (params.recoveryHint ?? '').trim().toLowerCase();
    if (!hintInput) {
      return { ok: false, error: 'Vui lòng nhập từ khóa khôi phục hoặc chọn đặt lại trực tiếp.' };
    }
    if (hashSecret(user.salt, hintInput) !== user.recoveryHintHash) {
      return { ok: false, error: 'Từ khóa khôi phục không đúng.' };
    }
  }

  if (params.newPassword.length === 0) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu mới.' };
  }
  if (params.newPassword !== params.confirmPassword) {
    return { ok: false, error: 'Mật khẩu mới xác nhận không khớp.' };
  }

  const newSalt = makeSalt();
  const updated: UserAccount = {
    ...user,
    salt: newSalt,
    passwordHash: hashSecret(newSalt, params.newPassword),
    // Re-hash hint with new salt if verified
    recoveryHintHash:
      user.hasRecoveryHint && !params.bypassHint && params.recoveryHint
        ? hashSecret(newSalt, params.recoveryHint.trim().toLowerCase())
        : params.bypassHint
          ? null
          : user.recoveryHintHash,
    hasRecoveryHint: params.bypassHint ? false : user.hasRecoveryHint,
    updatedAt: new Date().toISOString(),
  };

  accounts[key] = updated;
  saveAccounts(accounts);
  return { ok: true, user: updated };
}

export function changeAccountPassword(params: {
  usernameKey: string;
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): AuthResult {
  const accounts = loadAccounts();
  const user = accounts[params.usernameKey];
  if (!user) {
    return { ok: false, error: 'Tài khoản không tồn tại.' };
  }
  if (hashSecret(user.salt, params.currentPassword) !== user.passwordHash) {
    return { ok: false, error: 'Mật khẩu hiện tại không đúng.' };
  }
  if (params.newPassword.length === 0) {
    return { ok: false, error: 'Vui lòng nhập mật khẩu mới.' };
  }
  if (params.newPassword !== params.confirmPassword) {
    return { ok: false, error: 'Mật khẩu mới xác nhận không khớp.' };
  }

  const newSalt = makeSalt();
  const updated: UserAccount = {
    ...user,
    salt: newSalt,
    passwordHash: hashSecret(newSalt, params.newPassword),
    recoveryHintHash: user.recoveryHintHash,
    hasRecoveryHint: user.hasRecoveryHint,
    updatedAt: new Date().toISOString(),
  };
  // Note: if user had a recoveryHintHash tied to the old salt, clear it so future resets go smoothly
  // unless user re-sets it. Keeping behavior honest and never locking user out.
  if (user.hasRecoveryHint) {
    updated.recoveryHintHash = null;
    updated.hasRecoveryHint = false;
  }

  accounts[params.usernameKey] = updated;
  saveAccounts(accounts);
  return { ok: true, user: updated };
}

export function logoutAccount(): void {
  saveSession(null);
}

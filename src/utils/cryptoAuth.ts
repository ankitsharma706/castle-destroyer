/**
 * Local Demonstration Authentication & Salted PBKDF2 Password Verification
 * Uses the browser Web Crypto API (SHA-256, 600,000 iterations, 16-byte random salt).
 * Legacy 100,000-iteration accounts are seamlessly upgraded on successful sign-in.
 * Plaintext passwords are never stored in LocalStorage.
 */

export interface LocalAccountRecord {
  id: string;
  username: string;
  email: string;
  saltHex: string;
  hashHex: string;
  iterations?: number;
  hashVersion?: number;
  createdAt: string;
}

export interface LocalSession {
  accountId: string;
  username: string;
  email: string;
  isGuest: boolean;
  rememberMe: boolean;
  signedInAt: string;
}

const ACCOUNTS_KEY = 'cd_dynasties_accounts_v1';
const SESSION_KEY = 'cd_dynasties_session_v1';
const SESSION_TEMP_KEY = 'cd_dynasties_temp_session_v1';

export const LEGACY_PBKDF2_ITERATIONS = 100_000;
export const PBKDF2_ITERATIONS = 600_000;
const CURRENT_HASH_VERSION = 2;

let inProcessAccountQueue: Promise<unknown> = Promise.resolve();

async function withAccountWriteLock<T>(task: () => Promise<T>): Promise<T> {
  const runSerialized = (): Promise<T> => {
    const next = inProcessAccountQueue.then(task, task);
    inProcessAccountQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  };

  if (typeof navigator !== 'undefined' && navigator.locks && typeof navigator.locks.request === 'function') {
    return navigator.locks.request('cd_dynasties_accounts_write_lock', async () => runSerialized());
  }
  return runSerialized();
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.slice(i, i + 2), 16);
  }
  return bytes;
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function derivePasswordHash(
  password: string,
  saltBytes?: Uint8Array,
  iterations = PBKDF2_ITERATIONS,
): Promise<{ saltHex: string; hashHex: string; iterations: number }> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('Secure cryptographic storage (Web Crypto API) is unavailable in this browser context.');
  }
  const salt = saltBytes ?? crypto.getRandomValues(new Uint8Array(16));
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  const saltBuffer = new ArrayBuffer(salt.byteLength);
  new Uint8Array(saltBuffer).set(salt);

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );

  return {
    saltHex: bytesToHex(salt),
    hashHex: bytesToHex(new Uint8Array(derivedBits)),
    iterations,
  };
}

export function loadLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is LocalAccountRecord =>
        item &&
        typeof item.id === 'string' &&
        typeof item.username === 'string' &&
        typeof item.email === 'string' &&
        typeof item.saltHex === 'string' &&
        typeof item.hashHex === 'string',
    );
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalAccountRecord[]): void {
  localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function validateRegistrationInput(
  username: string,
  email: string,
  password: string,
  confirmPassword: string,
): string | null {
  const trimmedUser = username.trim();
  const trimmedEmail = email.trim().toLowerCase();

  if (trimmedUser.length < 3 || trimmedUser.length > 24) {
    return 'Username must be between 3 and 24 characters.';
  }
  if (!/^[a-zA-Z0-9_\- ]+$/.test(trimmedUser)) {
    return 'Username may only contain letters, numbers, spaces, hyphens, or underscores.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
    return 'Enter a valid email address.';
  }
  if (password.length < 6) {
    return 'Password must be at least 6 characters long.';
  }
  if (password !== confirmPassword) {
    return 'Password and confirmation do not match.';
  }
  return null;
}

export async function registerLocalAccount(
  username: string,
  email: string,
  password: string,
  rememberMe: boolean,
): Promise<{ ok: true; session: LocalSession } | { ok: false; error: string }> {
  const trimmedUser = username.trim();
  const normalizedEmail = email.trim().toLowerCase();

  let derived: { saltHex: string; hashHex: string; iterations: number };
  try {
    derived = await derivePasswordHash(password, undefined, PBKDF2_ITERATIONS);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to derive a secure password hash in this browser.',
    };
  }

  return withAccountWriteLock(async () => {
    const latestAccounts = loadLocalAccounts();
    if (latestAccounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
      return { ok: false, error: 'An account with this email already exists on this device.' };
    }
    if (latestAccounts.some((a) => a.username.toLowerCase() === trimmedUser.toLowerCase())) {
      return { ok: false, error: 'This username is already taken on this device.' };
    }

    const accountId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `usr_${crypto.randomUUID().slice(0, 12)}`
        : `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

    const newAccount: LocalAccountRecord = {
      id: accountId,
      username: trimmedUser,
      email: normalizedEmail,
      saltHex: derived.saltHex,
      hashHex: derived.hashHex,
      iterations: derived.iterations,
      hashVersion: CURRENT_HASH_VERSION,
      createdAt: new Date().toISOString(),
    };

    const session: LocalSession = {
      accountId: newAccount.id,
      username: newAccount.username,
      email: newAccount.email,
      isGuest: false,
      rememberMe,
      signedInAt: new Date().toISOString(),
    };

    try {
      saveLocalAccounts([...latestAccounts, newAccount]);
    } catch {
      return {
        ok: false,
        error: 'Unable to store your local account. Browser storage may be full or disabled.',
      };
    }

    try {
      persistSession(session);
    } catch {
      try {
        saveLocalAccounts(latestAccounts);
      } catch {
        // Ignore rollback failure if storage is completely unwritable.
      }
      return {
        ok: false,
        error: 'Unable to persist your active session in browser storage.',
      };
    }

    return { ok: true, session };
  });
}

export async function authenticateLocalAccount(
  identifier: string,
  password: string,
  rememberMe: boolean,
): Promise<{ ok: true; session: LocalSession } | { ok: false; error: string }> {
  const query = identifier.trim().toLowerCase();
  if (!query || !password) {
    return { ok: false, error: 'Enter your email or username and password.' };
  }

  const accounts = loadLocalAccounts();
  const match = accounts.find(
    (a) => a.email.toLowerCase() === query || a.username.toLowerCase() === query,
  );
  if (!match) {
    return { ok: false, error: 'No local account found matching those credentials.' };
  }

  const accountIterations =
    typeof match.iterations === 'number' && match.iterations >= 10_000
      ? match.iterations
      : LEGACY_PBKDF2_ITERATIONS;

  let derived: { saltHex: string; hashHex: string; iterations: number };
  try {
    derived = await derivePasswordHash(password, hexToBytes(match.saltHex), accountIterations);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Unable to verify credentials because browser Web Crypto API is unavailable.',
    };
  }

  if (!timingSafeEqual(derived.hashHex, match.hashHex)) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }

  // Transparently upgrade legacy 100k-iteration accounts to 600k iterations on login.
  if (accountIterations < PBKDF2_ITERATIONS) {
    try {
      const upgraded = await derivePasswordHash(password, undefined, PBKDF2_ITERATIONS);
      await withAccountWriteLock(async () => {
        const latest = loadLocalAccounts();
        const nextAccounts = latest.map((acct) =>
          acct.id === match.id
            ? {
                ...acct,
                saltHex: upgraded.saltHex,
                hashHex: upgraded.hashHex,
                iterations: upgraded.iterations,
                hashVersion: CURRENT_HASH_VERSION,
              }
            : acct,
        );
        saveLocalAccounts(nextAccounts);
      });
    } catch {
      // Do not fail sign-in if seamless rehash upgrade cannot persist.
    }
  }

  const session: LocalSession = {
    accountId: match.id,
    username: match.username,
    email: match.email,
    isGuest: false,
    rememberMe,
    signedInAt: new Date().toISOString(),
  };

  try {
    persistSession(session);
  } catch {
    return {
      ok: false,
      error: 'Password verified, but your browser blocked saving the active session.',
    };
  }

  return { ok: true, session };
}

export function createGuestSession(): LocalSession {
  const session: LocalSession = {
    accountId: 'guest_commander',
    username: 'Guest Commander',
    email: 'guest@local.campaign',
    isGuest: true,
    rememberMe: true,
    signedInAt: new Date().toISOString(),
  };
  try {
    persistSession(session);
  } catch {
    // Allow guest play in memory even when browser storage is restricted.
  }
  return session;
}

export function persistSession(session: LocalSession): void {
  sessionStorage.removeItem(SESSION_TEMP_KEY);
  localStorage.removeItem(SESSION_KEY);
  if (session.rememberMe) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } else {
    sessionStorage.setItem(SESSION_TEMP_KEY, JSON.stringify(session));
  }
}

export function restoreSession(): LocalSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) ?? sessionStorage.getItem(SESSION_TEMP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.accountId === 'string' &&
      typeof parsed.username === 'string' &&
      typeof parsed.isGuest === 'boolean'
    ) {
      return parsed as LocalSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_TEMP_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments.
  }
}

/**
 * Local Demonstration Authentication & Salted PBKDF2 Password Verification
 * Uses the browser Web Crypto API (SHA-256, 100,000 iterations, 16-byte random salt).
 * Plaintext passwords are never stored in LocalStorage.
 */

export interface LocalAccountRecord {
  id: string;
  username: string;
  email: string;
  saltHex: string;
  hashHex: string;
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

const PBKDF2_ITERATIONS = 100_000;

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
): Promise<{ saltHex: string; hashHex: string }> {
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
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256,
  );

  return {
    saltHex: bytesToHex(salt),
    hashHex: bytesToHex(new Uint8Array(derivedBits)),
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
  const accounts = loadLocalAccounts();

  if (accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
    return { ok: false, error: 'An account with this email already exists on this device.' };
  }
  if (accounts.some((a) => a.username.toLowerCase() === trimmedUser.toLowerCase())) {
    return { ok: false, error: 'This username is already taken on this device.' };
  }

  const { saltHex, hashHex } = await derivePasswordHash(password);
  const newAccount: LocalAccountRecord = {
    id: `usr_${crypto.randomUUID().slice(0, 12)}`,
    username: trimmedUser,
    email: normalizedEmail,
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  };

  saveLocalAccounts([...accounts, newAccount]);

  const session: LocalSession = {
    accountId: newAccount.id,
    username: newAccount.username,
    email: newAccount.email,
    isGuest: false,
    rememberMe,
    signedInAt: new Date().toISOString(),
  };
  persistSession(session);
  return { ok: true, session };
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

  const derived = await derivePasswordHash(password, hexToBytes(match.saltHex));
  if (!timingSafeEqual(derived.hashHex, match.hashHex)) {
    return { ok: false, error: 'Incorrect password. Please try again.' };
  }

  const session: LocalSession = {
    accountId: match.id,
    username: match.username,
    email: match.email,
    isGuest: false,
    rememberMe,
    signedInAt: new Date().toISOString(),
  };
  persistSession(session);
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
  persistSession(session);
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
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_TEMP_KEY);
}

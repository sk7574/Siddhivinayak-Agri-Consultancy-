export interface StoredAccount {
  username: string;
  passwordHash: string;
  createdAt: number;
}

export interface AuthSession {
  username: string;
  loggedInAt: number;
  active: true;
}

export function normalizeUsername(username: string): string {
  return username.trim().toLowerCase();
}

export function validateAccountCreation(
  username: string,
  password: string,
  confirmPassword: string
): string | null {
  const trimmed = username.trim();
  if (trimmed.length < 2) {
    return 'Username must be at least 2 characters.';
  }
  if (password.length < 4) {
    return 'Password must be at least 4 characters.';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match.';
  }
  return null;
}

export function validateLoginInput(username: string, password: string): string | null {
  if (!username.trim()) {
    return 'Please enter your username.';
  }
  if (!password) {
    return 'Please enter your password.';
  }
  return null;
}

function deterministicFallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
}

export async function hashPassword(password: string, existingSalt?: string): Promise<string> {
  const salt = existingSalt || Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const payload = `${salt}:${password}`;

  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const data = new TextEncoder().encode(payload);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return `${salt}$${hex}`;
  }

  return `${salt}$fb_${deterministicFallbackHash(payload)}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const dollarIdx = storedHash.indexOf('$');
  if (dollarIdx <= 0) return false;
  const salt = storedHash.slice(0, dollarIdx);
  const computed = await hashPassword(password, salt);
  return computed === storedHash;
}

export async function verifyCredentials(
  account: StoredAccount | null,
  username: string,
  password: string
): Promise<boolean> {
  if (!account) return false;
  if (normalizeUsername(account.username) !== normalizeUsername(username)) {
    return false;
  }
  return verifyPassword(password, account.passwordHash);
}

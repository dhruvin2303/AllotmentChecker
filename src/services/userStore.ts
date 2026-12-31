/// <reference types="node" />
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

export interface StoredUser {
  id: string;
  name: string;
  phone: string; // "+91 XXXXX XXXXX"
  phoneDigits: string; // 10-digit canonical key
  createdAt: string;
  lastLoginAt: string;
  updatedAt: string;
  loginCount: number;
}

export class UserValidationError extends Error {}

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g;

export function normalizeUserName(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new UserValidationError('User name is required.');
  }
  const clean = raw.replace(CONTROL_CHARS, '').replace(/\s+/g, ' ').trim();
  if (clean.length < 2) {
    throw new UserValidationError('User name must be at least 2 characters.');
  }
  if (clean.length > 80) {
    throw new UserValidationError('User name must be 80 characters or fewer.');
  }
  return clean;
}

export function normalizeIndianPhone(raw: unknown): {
  phoneDigits: string;
  phone: string;
} {
  if (typeof raw !== 'string') {
    throw new UserValidationError('Phone number is required.');
  }
  const digits = raw.replace(/\D/g, '');
  const phoneDigits =
    digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits;
  if (!/^[0-9]{10}$/.test(phoneDigits)) {
    throw new UserValidationError('Enter a valid 10-digit mobile number.');
  }
  return {
    phoneDigits,
    phone: `+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`,
  };
}

function makeUserId(): string {
  return `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function getDefaultStorePath(): string {
  const configured = process.env.USERS_STORE_PATH?.trim();
  if (configured) return path.resolve(configured);
  return path.resolve(process.cwd(), 'data', 'users.json');
}

function isStoredUser(value: unknown): value is StoredUser {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    typeof r.phone === 'string' &&
    typeof r.phoneDigits === 'string' &&
    typeof r.createdAt === 'string' &&
    typeof r.lastLoginAt === 'string' &&
    typeof r.updatedAt === 'string' &&
    typeof r.loginCount === 'number'
  );
}

async function readUsersFile(filePath: string): Promise<StoredUser[]> {
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isStoredUser);
  } catch (err) {
    if ((err as { code?: string })?.code === 'ENOENT') return [];
    throw err;
  }
}

async function writeUsersFile(filePath: string, users: StoredUser[]): Promise<void> {
  const dir = path.dirname(filePath);
  await mkdir(dir, { recursive: true });
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tempPath, JSON.stringify(users, null, 2) + '\n', 'utf8');
  await rename(tempPath, filePath);
}

// Serialize concurrent writes within the same server process.
let writeQueue: Promise<unknown> = Promise.resolve();

function withLock<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

export async function recordUserLogin(
  input: { name: unknown; phone: unknown },
  storePath = getDefaultStorePath()
): Promise<{ user: StoredUser; created: boolean }> {
  const name = normalizeUserName(input.name);
  const { phoneDigits, phone } = normalizeIndianPhone(input.phone);

  return withLock(async () => {
    const users = await readUsersFile(storePath);
    const now = new Date().toISOString();
    const index = users.findIndex((u) => u.phoneDigits === phoneDigits);

    if (index >= 0) {
      const existing = users[index]!;
      const updated: StoredUser = {
        ...existing,
        name,
        phone,
        lastLoginAt: now,
        updatedAt: now,
        loginCount: existing.loginCount + 1,
      };
      users[index] = updated;
      await writeUsersFile(storePath, users);
      return { user: updated, created: false };
    }

    const createdUser: StoredUser = {
      id: makeUserId(),
      name,
      phone,
      phoneDigits,
      createdAt: now,
      lastLoginAt: now,
      updatedAt: now,
      loginCount: 1,
    };
    users.push(createdUser);
    await writeUsersFile(storePath, users);
    return { user: createdUser, created: true };
  });
}

export async function updateUserDetails(
  input: { name: unknown; phone: unknown },
  storePath = getDefaultStorePath()
): Promise<StoredUser | null> {
  const name = normalizeUserName(input.name);
  const { phoneDigits, phone } = normalizeIndianPhone(input.phone);

  return withLock(async () => {
    const users = await readUsersFile(storePath);
    const index = users.findIndex((u) => u.phoneDigits === phoneDigits);
    if (index < 0) return null;

    const existing = users[index]!;
    const updated: StoredUser = {
      ...existing,
      name,
      phone,
      updatedAt: new Date().toISOString(),
    };
    users[index] = updated;
    await writeUsersFile(storePath, users);
    return updated;
  });
}

export async function findUserByPhone(
  rawPhone: unknown,
  storePath = getDefaultStorePath()
): Promise<StoredUser | null> {
  const { phoneDigits } = normalizeIndianPhone(rawPhone);
  const users = await readUsersFile(storePath);
  return users.find((u) => u.phoneDigits === phoneDigits) ?? null;
}

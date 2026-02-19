/**
 * ATProto client utilities
 */

import { AtpAgent } from '@atproto/api';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const CONFIG_DIR = path.join(os.homedir(), '.func.blue');
const SESSION_FILE = path.join(CONFIG_DIR, 'session.json');

interface StoredSession {
  service: string;
  did: string;
  handle: string;
  accessJwt: string;
  refreshJwt: string;
}

export async function getAuthenticatedAgent(): Promise<AtpAgent> {
  // Try to load existing session
  const session = loadSession();
  if (session) {
    const agent = new AtpAgent({ service: session.service });
    try {
      await agent.resumeSession({
        did: session.did,
        handle: session.handle,
        accessJwt: session.accessJwt,
        refreshJwt: session.refreshJwt,
        active: true,
      });
      return agent;
    } catch {
      // Session expired, need to re-authenticate
    }
  }

  throw new Error(
    'Not authenticated. Run "func auth login" to authenticate with your ATProto account.',
  );
}

export async function login(
  service: string,
  identifier: string,
  password: string,
): Promise<AtpAgent> {
  const agent = new AtpAgent({ service });
  const response = await agent.login({ identifier, password });

  // Save session
  saveSession({
    service,
    did: response.data.did,
    handle: response.data.handle,
    accessJwt: response.data.accessJwt,
    refreshJwt: response.data.refreshJwt,
  });

  return agent;
}

export function logout(): void {
  if (fs.existsSync(SESSION_FILE)) {
    fs.unlinkSync(SESSION_FILE);
  }
}

function loadSession(): StoredSession | null {
  if (!fs.existsSync(SESSION_FILE)) {
    return null;
  }

  try {
    const content = fs.readFileSync(SESSION_FILE, 'utf-8');
    return JSON.parse(content) as StoredSession;
  } catch {
    return null;
  }
}

function saveSession(session: StoredSession): void {
  if (!fs.existsSync(CONFIG_DIR)) {
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
  }

  fs.writeFileSync(SESSION_FILE, JSON.stringify(session, null, 2), {
    mode: 0o600, // Owner read/write only
  });
}

export function getCurrentDid(): string | null {
  const session = loadSession();
  return session?.did ?? null;
}

/**
 * KV storage for function ephemeral data
 */

export interface KvEntry {
  value: Buffer;
  expiresAt?: Date;
}

export interface KvStore {
  get(deployUri: string, key: string): Promise<Buffer | null>;
  set(deployUri: string, key: string, value: Buffer, ttlMs?: number): Promise<void>;
  delete(deployUri: string, key: string): Promise<boolean>;
  list(deployUri: string, prefix?: string): Promise<string[]>;
  size(deployUri: string): Promise<number>;
  clear(deployUri: string): Promise<void>;
}

/**
 * In-memory KV store (for development)
 */
export class MemoryKvStore implements KvStore {
  private stores = new Map<string, Map<string, KvEntry>>();

  private getStore(deployUri: string): Map<string, KvEntry> {
    let store = this.stores.get(deployUri);
    if (!store) {
      store = new Map();
      this.stores.set(deployUri, store);
    }
    return store;
  }

  private isExpired(entry: KvEntry): boolean {
    return entry.expiresAt !== undefined && entry.expiresAt < new Date();
  }

  async get(deployUri: string, key: string): Promise<Buffer | null> {
    const store = this.getStore(deployUri);
    const entry = store.get(key);
    if (!entry || this.isExpired(entry)) {
      if (entry) store.delete(key);
      return null;
    }
    return entry.value;
  }

  async set(deployUri: string, key: string, value: Buffer, ttlMs?: number): Promise<void> {
    const store = this.getStore(deployUri);
    const entry: KvEntry = {
      value,
      expiresAt: ttlMs ? new Date(Date.now() + ttlMs) : undefined,
    };
    store.set(key, entry);
  }

  async delete(deployUri: string, key: string): Promise<boolean> {
    const store = this.getStore(deployUri);
    return store.delete(key);
  }

  async list(deployUri: string, prefix?: string): Promise<string[]> {
    const store = this.getStore(deployUri);
    const keys: string[] = [];
    for (const [key, entry] of store) {
      if (this.isExpired(entry)) {
        store.delete(key);
        continue;
      }
      if (!prefix || key.startsWith(prefix)) {
        keys.push(key);
      }
    }
    return keys;
  }

  async size(deployUri: string): Promise<number> {
    const store = this.getStore(deployUri);
    let totalSize = 0;
    for (const [key, entry] of store) {
      if (this.isExpired(entry)) {
        store.delete(key);
        continue;
      }
      totalSize += key.length + entry.value.length;
    }
    return totalSize;
  }

  async clear(deployUri: string): Promise<void> {
    this.stores.delete(deployUri);
  }
}

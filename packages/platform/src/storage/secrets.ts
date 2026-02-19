/**
 * Secrets storage with encryption at rest
 */

import * as crypto from 'node:crypto';

export interface StoredSecret {
  key: string;
  value: string;
}

export interface SecretsStore {
  get(deployUri: string, key: string): Promise<string | null>;
  set(deployUri: string, key: string, value: string): Promise<void>;
  delete(deployUri: string, key: string): Promise<boolean>;
  list(deployUri: string): Promise<StoredSecret[]>;
}

/**
 * In-memory secrets store with encryption (for development)
 */
export class MemorySecretsStore implements SecretsStore {
  private secrets = new Map<string, Map<string, string>>();
  private encryptionKey: Buffer;

  constructor(encryptionKeyHex?: string) {
    // Use provided key or generate a random one
    if (encryptionKeyHex) {
      this.encryptionKey = Buffer.from(encryptionKeyHex, 'hex');
    } else {
      this.encryptionKey = crypto.randomBytes(32);
    }
  }

  private encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return Buffer.concat([iv, authTag, encrypted]).toString('base64');
  }

  private decrypt(ciphertext: string): string {
    const data = Buffer.from(ciphertext, 'base64');
    const iv = data.subarray(0, 16);
    const authTag = data.subarray(16, 32);
    const encrypted = data.subarray(32);
    const decipher = crypto.createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
    decipher.setAuthTag(authTag);
    return decipher.update(encrypted) + decipher.final('utf8');
  }

  async get(deployUri: string, key: string): Promise<string | null> {
    const deploySecrets = this.secrets.get(deployUri);
    if (!deploySecrets) return null;
    const encrypted = deploySecrets.get(key);
    if (!encrypted) return null;
    return this.decrypt(encrypted);
  }

  async set(deployUri: string, key: string, value: string): Promise<void> {
    let deploySecrets = this.secrets.get(deployUri);
    if (!deploySecrets) {
      deploySecrets = new Map();
      this.secrets.set(deployUri, deploySecrets);
    }
    deploySecrets.set(key, this.encrypt(value));
  }

  async delete(deployUri: string, key: string): Promise<boolean> {
    const deploySecrets = this.secrets.get(deployUri);
    if (!deploySecrets) return false;
    return deploySecrets.delete(key);
  }

  async list(deployUri: string): Promise<StoredSecret[]> {
    const deploySecrets = this.secrets.get(deployUri);
    if (!deploySecrets) return [];
    return Array.from(deploySecrets.entries()).map(([key, encrypted]) => ({
      key,
      value: this.decrypt(encrypted),
    }));
  }
}

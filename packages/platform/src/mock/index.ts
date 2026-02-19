/**
 * Mock mode for local development without ATProto
 *
 * Run the platform with MOCK_MODE=true to use in-memory storage
 * and skip all ATProto interactions.
 */

import type { StoredDeployment } from '../storage/deployments.js';
import type { Capabilities } from '@func.blue/common';

export interface MockDeployment {
  name: string;
  wasmPath: string;
  capabilities?: Capabilities;
}

/**
 * Create a mock deployment for local testing
 */
export function createMockDeployment(
  deployUri: string,
  config: MockDeployment,
): StoredDeployment {
  return {
    deployUri,
    defUri: `at://did:plc:mock/blue.func.def/mock`,
    ownerDid: 'did:plc:mock-user',
    platformDid: 'did:plc:mock-platform',
    wasmCid: `mock-cid-${Date.now()}`,
    status: 'active',
    capabilities: config.capabilities ?? {},
    limits: {
      memoryLimitBytes: 128 * 1024 * 1024,
      timeoutMs: 30000,
      maxConcurrency: 10,
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/**
 * Mock blob fetcher that reads from local filesystem
 */
export class MockBlobFetcher {
  private blobs = new Map<string, string>(); // CID -> file path

  register(cid: string, filePath: string): void {
    this.blobs.set(cid, filePath);
  }

  async fetch(cid: string): Promise<Buffer> {
    const filePath = this.blobs.get(cid);
    if (!filePath) {
      throw new Error(`Mock blob not found: ${cid}`);
    }

    const fs = await import('node:fs');
    return fs.readFileSync(filePath);
  }
}

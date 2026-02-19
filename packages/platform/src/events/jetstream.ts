/**
 * Jetstream client for receiving ATProto events
 */

import WebSocket from 'ws';
import type { Config } from '../config.js';
import type { EventRouter } from './router.js';

export interface JetstreamEvent {
  did: string;
  time_us: number;
  kind: 'commit' | 'identity' | 'account';
  commit?: {
    rev: string;
    operation: 'create' | 'update' | 'delete';
    collection: string;
    rkey: string;
    record?: unknown;
    cid?: string;
  };
}

export interface JetstreamClientOptions {
  config: Config;
  router: EventRouter;
}

export class JetstreamClient {
  private ws: WebSocket | null = null;
  private reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
  private running = false;

  constructor(private options: JetstreamClientOptions) {}

  start(): void {
    if (this.running) return;
    this.running = true;
    this.connect();
    console.log('Jetstream client started');
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
      this.reconnectTimeout = null;
    }

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    console.log('Jetstream client stopped');
  }

  private connect(): void {
    if (!this.running) return;

    const { config, router } = this.options;
    const url = new URL(config.jetstream.url);

    // Add wanted collections to URL
    const collections = router.getWantedCollections();
    if (collections.length > 0) {
      collections.forEach((c) => url.searchParams.append('wantedCollections', c));
    }

    this.ws = new WebSocket(url.toString());

    this.ws.on('open', () => {
      console.log('Jetstream connected');
    });

    this.ws.on('message', (data: Buffer) => {
      try {
        const event = JSON.parse(data.toString()) as JetstreamEvent;
        this.handleEvent(event);
      } catch (err) {
        console.error('Failed to parse Jetstream event:', err);
      }
    });

    this.ws.on('close', () => {
      console.log('Jetstream disconnected');
      this.scheduleReconnect();
    });

    this.ws.on('error', (err) => {
      console.error('Jetstream error:', err);
      this.ws?.close();
    });
  }

  private scheduleReconnect(): void {
    if (!this.running) return;

    this.reconnectTimeout = setTimeout(() => {
      console.log('Reconnecting to Jetstream...');
      this.connect();
    }, 5000);
  }

  private handleEvent(event: JetstreamEvent): void {
    if (event.kind !== 'commit' || !event.commit) return;

    const { router } = this.options;
    router.routeEvent({
      did: event.did,
      collection: event.commit.collection,
      operation: event.commit.operation,
      rkey: event.commit.rkey,
      record: event.commit.record,
      cid: event.commit.cid,
    });
  }
}

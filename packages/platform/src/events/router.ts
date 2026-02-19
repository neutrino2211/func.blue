/**
 * Event router for matching events to subscriptions
 */

import type { SubscriptionEntry } from '../watchers/subscription.js';
import type { Executor } from '../runtime/executor.js';
import type { DeploymentStore } from '../storage/deployments.js';
import type { SecretsStore } from '../storage/secrets.js';

export interface RoutedEvent {
  did: string;
  collection: string;
  operation: 'create' | 'update' | 'delete';
  rkey: string;
  record?: unknown;
  cid?: string;
}

export interface EventRouterOptions {
  executor: Executor;
  deployments: DeploymentStore;
  secrets: SecretsStore;
}

export class EventRouter {
  private subscriptions = new Map<string, SubscriptionEntry>();

  constructor(private options: EventRouterOptions) {}

  registerSubscription(subscription: SubscriptionEntry): void {
    this.subscriptions.set(subscription.subscriptionUri, subscription);
  }

  unregisterSubscription(subscriptionUri: string): void {
    this.subscriptions.delete(subscriptionUri);
  }

  getWantedCollections(): string[] {
    const collections = new Set<string>();
    for (const sub of this.subscriptions.values()) {
      for (const collection of sub.filter.collections) {
        collections.add(collection);
      }
    }
    return Array.from(collections);
  }

  async routeEvent(event: RoutedEvent): Promise<void> {
    const matchingSubscriptions = this.findMatchingSubscriptions(event);

    // Invoke functions for all matching subscriptions
    await Promise.allSettled(
      matchingSubscriptions.map((sub) => this.invokeForSubscription(sub, event)),
    );
  }

  private findMatchingSubscriptions(event: RoutedEvent): SubscriptionEntry[] {
    const matching: SubscriptionEntry[] = [];

    for (const sub of this.subscriptions.values()) {
      if (!sub.enabled) continue;

      // Check collection match
      const collectionMatches = sub.filter.collections.some((pattern) => {
        if (pattern === event.collection) return true;
        // Support wildcard patterns like "app.bsky.feed.*"
        if (pattern.endsWith('*')) {
          const prefix = pattern.slice(0, -1);
          return event.collection.startsWith(prefix);
        }
        return false;
      });
      if (!collectionMatches) continue;

      // Check operation match
      if (sub.filter.operations && sub.filter.operations.length > 0) {
        if (!sub.filter.operations.includes(event.operation)) continue;
      }

      // Check repo match
      if (sub.filter.repos && sub.filter.repos.length > 0) {
        if (!sub.filter.repos.includes(event.did)) continue;
      }

      matching.push(sub);
    }

    return matching;
  }

  private async invokeForSubscription(
    subscription: SubscriptionEntry,
    event: RoutedEvent,
  ): Promise<void> {
    const { executor, deployments, secrets } = this.options;

    try {
      const deployment = await deployments.get(subscription.deployUri);
      if (!deployment || deployment.status !== 'active') {
        console.warn(`Skipping event for inactive deployment: ${subscription.deployUri}`);
        return;
      }

      const deploySecrets = await secrets.list(subscription.deployUri);

      const result = await executor.invoke({
        deployUri: subscription.deployUri,
        wasmCid: deployment.wasmCid,
        input: JSON.stringify({
          type: 'event',
          event: {
            did: event.did,
            collection: event.collection,
            operation: event.operation,
            rkey: event.rkey,
            record: event.record,
            cid: event.cid,
          },
        }),
        env: Object.fromEntries(deploySecrets.map((s) => [s.key, s.value])),
        capabilities: deployment.capabilities,
        limits: deployment.limits,
      });

      console.log(`Event handled by ${subscription.deployUri}:`, {
        durationMs: result.metrics.durationMs,
      });
    } catch (err) {
      console.error(`Event handling failed for ${subscription.deployUri}:`, err);
    }
  }
}

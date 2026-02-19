/**
 * Subscription record watcher
 *
 * Watches for blue.func.subscription records and registers them
 * with the event router for triggering function invocations.
 */

import type { FuncSubscription } from '@func.blue/common';
import type { Config } from '../config.js';
import type { DeploymentStore } from '../storage/deployments.js';
import type { EventRouter } from '../events/router.js';

export interface SubscriptionEntry {
  subscriptionUri: string;
  deployUri: string;
  filter: FuncSubscription['filter'];
  enabled: boolean;
}

export interface SubscriptionWatcherOptions {
  config: Config;
  deployments: DeploymentStore;
  router: EventRouter;
}

export class SubscriptionWatcher {
  private subscriptions = new Map<string, SubscriptionEntry>();
  private running = false;
  private pollInterval: ReturnType<typeof setInterval> | null = null;

  constructor(private options: SubscriptionWatcherOptions) {}

  start(): void {
    if (this.running) return;
    this.running = true;

    // Poll for subscription changes every 30 seconds
    this.pollInterval = setInterval(() => {
      this.poll().catch((err) => {
        console.error('Subscription watcher poll error:', err);
      });
    }, 30_000);

    console.log('Subscription watcher started');
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    console.log('Subscription watcher stopped');
  }

  private async poll(): Promise<void> {
    console.log('Polling for subscription changes...');
  }

  /**
   * Register a subscription
   */
  async registerSubscription(
    subscriptionUri: string,
    subscription: FuncSubscription,
  ): Promise<void> {
    const { deployments, router } = this.options;

    // Verify the deployment exists and is active
    const deployment = await deployments.get(subscription.deploy);
    if (!deployment || deployment.status !== 'active') {
      console.warn(`Subscription ${subscriptionUri} references inactive deployment`);
      return;
    }

    const entry: SubscriptionEntry = {
      subscriptionUri,
      deployUri: subscription.deploy,
      filter: subscription.filter,
      enabled: subscription.enabled ?? true,
    };

    this.subscriptions.set(subscriptionUri, entry);

    // Register with router if enabled
    if (entry.enabled) {
      router.registerSubscription(entry);
    }

    console.log(`Subscription registered: ${subscriptionUri}`);
  }

  /**
   * Unregister a subscription
   */
  async unregisterSubscription(subscriptionUri: string): Promise<void> {
    const entry = this.subscriptions.get(subscriptionUri);
    if (!entry) return;

    this.subscriptions.delete(subscriptionUri);
    this.options.router.unregisterSubscription(subscriptionUri);

    console.log(`Subscription unregistered: ${subscriptionUri}`);
  }

  /**
   * Get all subscriptions for a deployment
   */
  getSubscriptionsForDeployment(deployUri: string): SubscriptionEntry[] {
    return Array.from(this.subscriptions.values()).filter(
      (s) => s.deployUri === deployUri,
    );
  }
}

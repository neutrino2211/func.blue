/**
 * Schedule record watcher
 *
 * Watches for blue.func.schedule records and registers them
 * with the cron scheduler.
 */

import type { FuncSchedule } from '@func.blue/common';
import type { Config } from '../config.js';
import type { DeploymentStore } from '../storage/deployments.js';
import type { CronScheduler } from '../scheduler/cron.js';

export interface ScheduleEntry {
  scheduleUri: string;
  deployUri: string;
  cron: string;
  timezone: string;
  input?: unknown;
  enabled: boolean;
}

export interface ScheduleWatcherOptions {
  config: Config;
  deployments: DeploymentStore;
  scheduler: CronScheduler;
}

export class ScheduleWatcher {
  private schedules = new Map<string, ScheduleEntry>();
  private running = false;
  private pollInterval: ReturnType<typeof setInterval> | null = null;

  constructor(private options: ScheduleWatcherOptions) {}

  start(): void {
    if (this.running) return;
    this.running = true;

    // Poll for schedule changes every 30 seconds
    this.pollInterval = setInterval(() => {
      this.poll().catch((err) => {
        console.error('Schedule watcher poll error:', err);
      });
    }, 30_000);

    console.log('Schedule watcher started');
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;

    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }

    console.log('Schedule watcher stopped');
  }

  private async poll(): Promise<void> {
    console.log('Polling for schedule changes...');
  }

  /**
   * Register a schedule
   */
  async registerSchedule(
    scheduleUri: string,
    schedule: FuncSchedule,
  ): Promise<void> {
    const { deployments, scheduler } = this.options;

    // Verify the deployment exists and is active
    const deployment = await deployments.get(schedule.deploy);
    if (!deployment || deployment.status !== 'active') {
      console.warn(`Schedule ${scheduleUri} references inactive deployment`);
      return;
    }

    const entry: ScheduleEntry = {
      scheduleUri,
      deployUri: schedule.deploy,
      cron: schedule.cron,
      timezone: schedule.timezone ?? 'UTC',
      input: schedule.input,
      enabled: schedule.enabled ?? true,
    };

    this.schedules.set(scheduleUri, entry);

    // Register with scheduler if enabled
    if (entry.enabled) {
      scheduler.registerSchedule(entry);
    }

    console.log(`Schedule registered: ${scheduleUri}`);
  }

  /**
   * Unregister a schedule
   */
  async unregisterSchedule(scheduleUri: string): Promise<void> {
    const entry = this.schedules.get(scheduleUri);
    if (!entry) return;

    this.schedules.delete(scheduleUri);
    this.options.scheduler.unregisterSchedule(scheduleUri);

    console.log(`Schedule unregistered: ${scheduleUri}`);
  }

  /**
   * Get all schedules for a deployment
   */
  getSchedulesForDeployment(deployUri: string): ScheduleEntry[] {
    return Array.from(this.schedules.values()).filter(
      (s) => s.deployUri === deployUri,
    );
  }
}

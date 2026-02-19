/**
 * Cron scheduler for scheduled function invocations
 */

import cron from 'node-cron';
import type { ScheduleEntry } from '../watchers/schedule.js';
import type { Executor } from '../runtime/executor.js';
import type { DeploymentStore } from '../storage/deployments.js';
import type { SecretsStore } from '../storage/secrets.js';

export interface CronSchedulerOptions {
  executor: Executor;
  deployments: DeploymentStore;
  secrets: SecretsStore;
}

export class CronScheduler {
  private tasks = new Map<string, cron.ScheduledTask>();

  constructor(private options: CronSchedulerOptions) {}

  registerSchedule(schedule: ScheduleEntry): void {
    // Validate cron expression
    if (!cron.validate(schedule.cron)) {
      console.error(`Invalid cron expression: ${schedule.cron}`);
      return;
    }

    // Create and start the task
    const task = cron.schedule(
      schedule.cron,
      () => {
        this.executeSchedule(schedule).catch((err) => {
          console.error(`Scheduled execution failed for ${schedule.scheduleUri}:`, err);
        });
      },
      {
        timezone: schedule.timezone,
        scheduled: true,
      },
    );

    this.tasks.set(schedule.scheduleUri, task);
    console.log(`Cron schedule registered: ${schedule.scheduleUri} (${schedule.cron})`);
  }

  unregisterSchedule(scheduleUri: string): void {
    const task = this.tasks.get(scheduleUri);
    if (task) {
      task.stop();
      this.tasks.delete(scheduleUri);
      console.log(`Cron schedule unregistered: ${scheduleUri}`);
    }
  }

  private async executeSchedule(schedule: ScheduleEntry): Promise<void> {
    const { executor, deployments, secrets } = this.options;

    const deployment = await deployments.get(schedule.deployUri);
    if (!deployment || deployment.status !== 'active') {
      console.warn(`Skipping scheduled invocation for inactive deployment: ${schedule.deployUri}`);
      return;
    }

    const deploySecrets = await secrets.list(schedule.deployUri);

    try {
      const result = await executor.invoke({
        deployUri: schedule.deployUri,
        wasmCid: deployment.wasmCid,
        input: JSON.stringify({
          type: 'scheduled',
          schedule: {
            uri: schedule.scheduleUri,
            cron: schedule.cron,
            timezone: schedule.timezone,
            input: schedule.input,
            triggeredAt: new Date().toISOString(),
          },
        }),
        env: Object.fromEntries(deploySecrets.map((s) => [s.key, s.value])),
        capabilities: deployment.capabilities,
        limits: deployment.limits,
      });

      console.log(`Scheduled invocation completed for ${schedule.scheduleUri}:`, {
        durationMs: result.metrics.durationMs,
      });
    } catch (err) {
      console.error(`Scheduled invocation failed for ${schedule.scheduleUri}:`, err);
    }
  }

  stopAll(): void {
    for (const [uri, task] of this.tasks) {
      task.stop();
      console.log(`Cron schedule stopped: ${uri}`);
    }
    this.tasks.clear();
  }
}

/**
 * Shared AWS Step Functions client and rescue workflow starter for DaawatDrop.
 */

import {
  SFNClient,
  StartExecutionCommand,
  StopExecutionCommand,
  type StartExecutionCommandInput,
} from '@aws-sdk/client-sfn';

export const STATE_MACHINE_ARN = process.env.STATE_MACHINE_ARN ?? '';

export const sfnClient = new SFNClient({});

export interface StartRescueWorkflowInput {
  batchId: string;
  city: string;
  venue: string;
  waitSeconds: number;
  maxEscalationCount?: number;
  eventId?: string;
  estimatedServings?: number;
  notifiedCount?: number;
  notifiedNgoIds?: string[];
}

export interface StartRescueWorkflowResult {
  executionArn: string;
  stubbed: boolean;
}

/**
 * Launches the SurplusRescueStateMachine execution for a surplus batch.
 */
export async function startRescueWorkflow(
  input: StartRescueWorkflowInput,
): Promise<StartRescueWorkflowResult> {
  if (!STATE_MACHINE_ARN) {
    console.warn('[sfn] STATE_MACHINE_ARN is not set; skipping Step Functions start');
    return {
      executionArn: '',
      stubbed: true,
    };
  }

  const safeBatchId = input.batchId.replace(/[^a-zA-Z0-9-_]/g, '').slice(0, 50) || 'batch';
  const params: StartExecutionCommandInput = {
    stateMachineArn: STATE_MACHINE_ARN,
    name: `rescue-${safeBatchId}-${Date.now()}`,
    input: JSON.stringify(input),
  };

  const res = await sfnClient.send(new StartExecutionCommand(params));

  return {
    executionArn: res.executionArn ?? '',
    stubbed: false,
  };
}

/**
 * Best-effort stop for an active Step Functions rescue execution.
 * Swallows already-completed/missing execution errors so lifecycle transitions never fail on stop.
 */
export async function stopRescueWorkflow(
  executionArn?: string,
  cause = 'Stopped by host action',
): Promise<boolean> {
  const trimmed = executionArn?.trim();
  if (!trimmed) {
    return false;
  }

  try {
    await sfnClient.send(
      new StopExecutionCommand({
        executionArn: trimmed,
        cause,
      }),
    );
    return true;
  } catch (error) {
    console.warn('[sfn] Best-effort StopExecution failed', {
      executionArn: trimmed,
      error: error instanceof Error ? error.message : String(error),
    });
    return false;
  }
}

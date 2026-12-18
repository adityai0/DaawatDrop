/**
 * Shared AWS Step Functions client and rescue workflow starter for DaawatDrop.
 */

import {
  SFNClient,
  StartExecutionCommand,
  type StartExecutionCommandInput,
} from '@aws-sdk/client-sfn';

export const STATE_MACHINE_ARN = process.env.STATE_MACHINE_ARN ?? '';

export const sfnClient = new SFNClient({});

export interface StartRescueWorkflowInput {
  batchId: string;
  city: string;
  venue: string;
  waitSeconds: number;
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

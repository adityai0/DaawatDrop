/**
 * Shared AWS Step Functions client and rescue workflow starter for DaawatDrop.
 */

import { SFNClient, type StartExecutionCommandInput } from '@aws-sdk/client-sfn';

export const STATE_MACHINE_ARN = process.env.STATE_MACHINE_ARN ?? '';

export const sfnClient = new SFNClient({});

export interface StartRescueWorkflowInput {
  batchId: string;
  eventId: string;
  estimatedServings?: number;
}

export interface StartRescueWorkflowResult {
  executionArn: string;
  stubbed: boolean;
}

/**
 * Placeholder helper to launch the SurplusRescueStateMachine execution for a surplus batch.
 */
export async function startRescueWorkflow(
  input: StartRescueWorkflowInput,
): Promise<StartRescueWorkflowResult> {
  const params: StartExecutionCommandInput = {
    stateMachineArn: STATE_MACHINE_ARN,
    name: `rescue-${input.batchId}-${Date.now()}`,
    input: JSON.stringify(input),
  };

  // TODO: Replace stub with `const res = await sfnClient.send(new StartExecutionCommand(params));`
  console.info('[sfn] TODO startRescueWorkflow', params);

  return {
    executionArn: `arn:aws:states:local:000000000000:execution:surplus-rescue:stub-${input.batchId}`,
    stubbed: true,
  };
}

/**
 * Shared Amazon SNS client and placeholder alert publisher for DaawatDrop NGO notifications.
 */

import { SNSClient, type PublishCommandInput } from '@aws-sdk/client-sns';

export const ALERTS_TOPIC_ARN = process.env.ALERTS_TOPIC_ARN ?? '';

export const snsClient = new SNSClient({});

export interface PublishAlertInput {
  subject: string;
  message: string;
  topicArn?: string;
  attributes?: PublishCommandInput['MessageAttributes'];
}

export interface PublishAlertResult {
  messageId: string;
  stubbed: boolean;
}

/**
 * Placeholder helper to publish surplus availability or escalation alerts to SNS.
 */
export async function publishAlert(input: PublishAlertInput): Promise<PublishAlertResult> {
  const params: PublishCommandInput = {
    TopicArn: input.topicArn ?? ALERTS_TOPIC_ARN,
    Subject: input.subject,
    Message: input.message,
    MessageAttributes: input.attributes,
  };

  // TODO: Replace stub with `const res = await snsClient.send(new PublishCommand(params));`
  console.info('[sns] TODO publishAlert', params);

  return {
    messageId: 'stub-message-id',
    stubbed: true,
  };
}

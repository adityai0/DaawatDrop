/**
 * Shared Amazon SNS client and alert publisher for DaawatDrop NGO notifications.
 */

import { PublishCommand, SNSClient, type PublishCommandInput } from '@aws-sdk/client-sns';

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
 * Publishes surplus availability, escalation, or expiration alerts to SNS.
 */
export async function publishAlert(input: PublishAlertInput): Promise<PublishAlertResult> {
  const topicArn = input.topicArn ?? ALERTS_TOPIC_ARN;
  if (!topicArn) {
    console.warn('[sns] ALERTS_TOPIC_ARN is not set; skipping SNS publish');
    return {
      messageId: 'local-skipped',
      stubbed: true,
    };
  }

  const params: PublishCommandInput = {
    TopicArn: topicArn,
    Subject: input.subject.slice(0, 100), // SNS Subject limit is 100 characters
    Message: input.message,
    MessageAttributes: input.attributes,
  };

  const res = await snsClient.send(new PublishCommand(params));

  return {
    messageId: res.MessageId ?? '',
    stubbed: false,
  };
}

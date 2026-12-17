/**
 * Shared DynamoDB DocumentClient setup and placeholder persistence helpers for DaawatDrop.
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  type GetCommandInput,
  type PutCommandInput,
  type UpdateCommandInput,
} from '@aws-sdk/lib-dynamodb';

export const TABLE_NAME = process.env.TABLE_NAME ?? 'DaawatDropTable';

export const dynamoClient = new DynamoDBClient({});

export const docClient = DynamoDBDocumentClient.from(dynamoClient, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

export interface DynamoRecordKey {
  PK: string;
  SK: string;
}

/**
 * Placeholder helper to fetch a single-table record by PK/SK.
 */
export async function getRecord<T extends Record<string, unknown>>(
  key: DynamoRecordKey,
): Promise<T | null> {
  const params: GetCommandInput = {
    TableName: TABLE_NAME,
    Key: key,
  };
  // TODO: Replace stub with `const res = await docClient.send(new GetCommand(params)); return (res.Item as T) ?? null;`
  console.info('[dynamo] TODO getRecord', params);
  return null;
}

/**
 * Placeholder helper to write a record into the DaawatDrop DynamoDB table.
 */
export async function putRecord(item: DynamoRecordKey & Record<string, unknown>): Promise<void> {
  const params: PutCommandInput = {
    TableName: TABLE_NAME,
    Item: item,
  };
  // TODO: Replace stub with `await docClient.send(new PutCommand(params));`
  console.info('[dynamo] TODO putRecord', params);
}

/**
 * Placeholder helper to update attributes on an existing record.
 */
export async function updateRecord(params: Omit<UpdateCommandInput, 'TableName'>): Promise<void> {
  const input: UpdateCommandInput = {
    TableName: TABLE_NAME,
    ...params,
  };
  // TODO: Replace stub with `await docClient.send(new UpdateCommand(input));`
  console.info('[dynamo] TODO updateRecord', input);
}

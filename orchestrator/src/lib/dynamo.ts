/**
 * Shared DynamoDB DocumentClient setup and single-table persistence helpers for DaawatDrop.
 */

import {
  DynamoDBClient,
  ConditionalCheckFailedException,
  TransactionCanceledException,
} from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
  TransactWriteCommand,
  type GetCommandInput,
  type PutCommandInput,
  type UpdateCommandInput,
  type DeleteCommandInput,
  type QueryCommandInput,
  type TransactWriteCommandInput,
} from '@aws-sdk/lib-dynamodb';

export const TABLE_NAME = process.env.TABLE_NAME ?? 'DaawatDropTable';
export const GSI1_NAME = process.env.GSI1_NAME ?? 'GSI1';

export const dynamoClient = new DynamoDBClient({});

export const docClient = DynamoDBDocumentClient.from(dynamoClient, {
  marshallOptions: {
    removeUndefinedValues: true,
    convertEmptyValues: false,
  },
});

export interface DynamoRecordKey {
  PK: string;
  SK: string;
}

export interface DynamoGsiKey {
  GSI1PK?: string;
  GSI1SK?: string;
}

/** Key builders to keep single-table prefixes consistent across all handlers */
export const Keys = {
  event: (eventId: string): DynamoRecordKey => ({
    PK: `EVENT#${eventId}`,
    SK: 'METADATA',
  }),
  batch: (batchId: string): DynamoRecordKey => ({
    PK: `BATCH#${batchId}`,
    SK: 'METADATA',
  }),
  ngo: (ngoId: string): DynamoRecordKey => ({
    PK: `NGO#${ngoId}`,
    SK: 'METADATA',
  }),
};

/**
 * Fetches a single item by its composite PK/SK. Returns null if not found.
 */
export async function getRecord<T extends Record<string, unknown>>(
  key: DynamoRecordKey,
): Promise<T | null> {
  const params: GetCommandInput = {
    TableName: TABLE_NAME,
    Key: key,
  };
  const res = await docClient.send(new GetCommand(params));
  return (res.Item as T | undefined) ?? null;
}

/**
 * Writes (or replaces) an item in the DaawatDrop DynamoDB table.
 * Pass `conditionExpression` (e.g., 'attribute_not_exists(PK)') to prevent accidental overwrites.
 */
export async function putRecord<T extends DynamoRecordKey>(
  item: T,
  conditionExpression?: string,
): Promise<void> {
  const params: PutCommandInput = {
    TableName: TABLE_NAME,
    Item: item,
    ...(conditionExpression ? { ConditionExpression: conditionExpression } : {}),
  };
  await docClient.send(new PutCommand(params));
}

/**
 * Updates attributes on an existing item and returns the updated attributes (ALL_NEW).
 * Throws ConditionalCheckFailedException if the ConditionExpression is not met.
 */
export async function updateRecord<T extends Record<string, unknown>>(
  params: Omit<UpdateCommandInput, 'TableName'>,
): Promise<T | null> {
  const input: UpdateCommandInput = {
    TableName: TABLE_NAME,
    ReturnValues: 'ALL_NEW',
    ...params,
  };
  const res = await docClient.send(new UpdateCommand(input));
  return (res.Attributes as T | undefined) ?? null;
}

/**
 * Deletes an item from the DaawatDrop DynamoDB table by its composite PK/SK.
 */
export async function deleteRecord(key: DynamoRecordKey): Promise<void> {
  const params: DeleteCommandInput = {
    TableName: TABLE_NAME,
    Key: key,
  };
  await docClient.send(new DeleteCommand(params));
}

/**
 * Strips internal single-table keys (PK, SK, GSI1PK, GSI1SK) before returning API payloads.
 */
export function stripDynamoKeys<T extends Record<string, unknown>>(
  record: T,
): Omit<T, keyof DynamoRecordKey | keyof DynamoGsiKey> {
  const copy = { ...record };
  delete copy.PK;
  delete copy.SK;
  delete copy.GSI1PK;
  delete copy.GSI1SK;
  return copy;
}

/**
 * Queries GSI1 by partition key (and optional sort key prefix).
 * Used for listing open batches in a city (e.g., `CITY#Jabalpur#AVAILABLE`)
 * or fetching NGOs by city/tier (e.g., `NGO#Jabalpur`).
 */
export async function queryByGsi<T extends Record<string, unknown>>(
  gsi1pk: string,
  gsi1skPrefix?: string,
): Promise<T[]> {
  const params: QueryCommandInput = {
    TableName: TABLE_NAME,
    IndexName: GSI1_NAME,
    KeyConditionExpression: gsi1skPrefix
      ? 'GSI1PK = :pk AND begins_with(GSI1SK, :skPrefix)'
      : 'GSI1PK = :pk',
    ExpressionAttributeValues: {
      ':pk': gsi1pk,
      ...(gsi1skPrefix ? { ':skPrefix': gsi1skPrefix } : {}),
    },
  };
  const res = await docClient.send(new QueryCommand(params));
  return (res.Items as T[] | undefined) ?? [];
}

/**
 * Executes an atomic multi-item DynamoDB transaction.
 */
export async function transactWrite(
  transactItems: NonNullable<TransactWriteCommandInput['TransactItems']>,
): Promise<void> {
  await docClient.send(
    new TransactWriteCommand({
      TransactItems: transactItems,
    }),
  );
}

/**
 * Type guard to detect atomic lock conflicts (e.g., double-claim race condition).
 */
export function isConditionalCheckFailed(error: unknown): boolean {
  return (
    error instanceof ConditionalCheckFailedException ||
    (typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      (error as { name?: string }).name === 'ConditionalCheckFailedException')
  );
}

/**
 * Type guard to detect DynamoDB transaction cancellations (e.g., concurrent surplus trigger).
 */
export function isTransactionCanceled(error: unknown): boolean {
  return (
    error instanceof TransactionCanceledException ||
    (typeof error === 'object' &&
      error !== null &&
      'name' in error &&
      (error as { name?: string }).name === 'TransactionCanceledException')
  );
}

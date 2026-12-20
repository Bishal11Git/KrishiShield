import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { seed, change, Problem } from './domain.mjs';

export const validWorkspace = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{16,80}$/.test(value);

export function localStore(folder) {
  mkdirSync(folder, { recursive: true });
  const file = id => join(folder, `${id}.json`);
  const read = id => existsSync(file(id)) ? JSON.parse(readFileSync(file(id), 'utf8')) : seed();
  const save = (id, value) => {
    const tmp = `${file(id)}.tmp`;
    writeFileSync(tmp, JSON.stringify(value, null, 2));
    renameSync(tmp, file(id));
  };
  return {
    mode: 'Local file storage',
    async get(id) { if (!existsSync(file(id))) save(id, seed()); return read(id); },
    async mutate(id, action, body) {
      // Synchronous read/modify/write is one operation in this single Node process.
      const next = change(read(id), action, body);
      save(id, next);
      return next;
    }
  };
}

export async function dynamoStore(tableName, sdk = null, client = null) {
  // Lambda ships SDK v3; the optional dependency manifest pins it for sam build.
  const { DynamoDBClient, GetItemCommand, PutItemCommand } = sdk || await import('@aws-sdk/client-dynamodb');
  const db = client || new DynamoDBClient({});
  const key = id => ({ WorkspaceId: { S: id } });
  async function get(id) {
    const response = await db.send(new GetItemCommand({ TableName: tableName, Key: key(id), ConsistentRead: true }));
    if (!response.Item) return null;
    return JSON.parse(response.Item.Payload.S);
  }
  async function save(id, state, expectedVersion) {
    const params = {
      TableName: tableName,
      Item: { ...key(id), Payload: { S: JSON.stringify(state) }, Version: { N: String(state.version) }, ExpiresAt: { N: String(Math.floor(Date.now()/1000) + 7*86400) } },
      ConditionExpression: expectedVersion === null ? 'attribute_not_exists(WorkspaceId)' : '#v = :expected',
      ...(expectedVersion === null ? {} : { ExpressionAttributeNames: { '#v': 'Version' }, ExpressionAttributeValues: { ':expected': { N: String(expectedVersion) } } })
    };
    await db.send(new PutItemCommand(params));
  }
  return {
    mode: 'Amazon DynamoDB',
    async get(id) {
      const existing = await get(id);
      if (existing) return existing;
      const initial = seed();
      try { await save(id, initial, null); return initial; }
      catch (error) { if (error.name !== 'ConditionalCheckFailedException') throw error; return get(id); }
    },
    async mutate(id, action, body) {
      // Stock and request status share one versioned document for the demo workspace.
      // A conditional write commits both or neither, even across Lambda instances.
      for (let attempt = 0; attempt < 6; attempt++) {
        const current = await get(id);
        const next = change(current || seed(), action, body);
        try { await save(id, next, current ? current.version : null); return next; }
        catch (error) {
          if (error.name !== 'ConditionalCheckFailedException') throw error;
          await new Promise(resolve => setTimeout(resolve, 15 * (attempt+1)));
        }
      }
      throw new Problem(409, 'Another update is in progress. Please refresh and retry.');
    }
  };
}

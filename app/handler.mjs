import { makeRouter } from './router.mjs';
import { dynamoStore } from './lib/store.mjs';

let routerPromise;
export async function handler(event) {
  routerPromise ||= dynamoStore(process.env.TABLE_NAME).then(makeRouter);
  const route = await routerPromise;
  const headers = Object.fromEntries(Object.entries(event.headers || {}).map(([k,v]) => [k.toLowerCase(),v]));
  const result = await route({ method: event.requestContext.http.method, path: event.rawPath, query: event.queryStringParameters || {}, headers, body: event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '' });
  return { ...result, isBase64Encoded: false };
}

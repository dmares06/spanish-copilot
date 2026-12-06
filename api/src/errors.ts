import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Stops the request with a message that is safe to show in the app. */
export function fail(status: ContentfulStatusCode, detail: string): never {
  throw new HTTPException(status, { message: detail });
}

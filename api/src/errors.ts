import { HTTPException } from 'hono/http-exception';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** Why a request was refused, when the app should react in a particular way. */
export type ErrorCode = 'upgrade' | 'voice_used_up';

/** Stops the request with a message that is safe to show in the app. */
export function fail(status: ContentfulStatusCode, detail: string, code?: ErrorCode): never {
  throw new HTTPException(status, { message: detail, cause: code });
}

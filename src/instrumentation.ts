import type { Instrumentation } from 'next';
import { hideQueryValues, logError } from '@/server/log';

export function register() {
  hideQueryValues();
}

/** Pages, routes and layouts that fail while rendering. Actions report through `runAction`. */
export const onRequestError: Instrumentation.onRequestError = (error, _request, context) => {
  const { digest } = error as { digest?: string };
  // The route pattern, such as `/pets/[id]`, never the address with its values.
  logError('request_failed', error, { route: context.routePath, ...(digest && { digest }) });
};

/**
 * SPDX-License-Identifier: AGPL-3.0-only
 */

/** These say that someone is there or has read something. They change nothing that a list shows. */
const QUIET = /\/(office|chat|users\/me\/push-devices)\//;

let started = 0;
let open = 0;

/** Counts what is being saved, so that an older answer of the server never undoes it on the screen */
export const trackWrite = <T>(url: string, request: Promise<T>): Promise<T> => {
  if (QUIET.test(url)) return request;
  started += 1;
  open += 1;
  const end = () => void (open -= 1);
  request.then(end, end);
  return request;
};

/** Gives a function that tells if nothing was saved since, nor is being saved now */
export const watchWrites = () => {
  const before = started;
  const wasIdle = open === 0;
  return () => wasIdle && open === 0 && started === before;
};

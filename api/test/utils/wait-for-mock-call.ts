const POLL_INTERVAL_MS = 10;
const DEFAULT_TIMEOUT_MS = 2000;
export const ASYNC_LISTENER_GRACE_MS = 150;

/**
 * Waits until a Jest mock has been called at least `expectedCallCount` times.
 * Needed because email listeners run asynchronously, after the HTTP response is sent.
 *
 * @param mockFunction - The mock to observe.
 * @param expectedCallCount - Minimum number of calls to wait for.
 * @param timeoutInMs - Maximum waiting time before failing.
 * @throws Error if the mock is not called in time.
 */
export async function waitForMockCall(
  mockFunction: jest.Mock,
  expectedCallCount = 1,
  timeoutInMs = DEFAULT_TIMEOUT_MS,
): Promise<void> {
  const deadline = Date.now() + timeoutInMs;
  while (mockFunction.mock.calls.length < expectedCallCount) {
    if (Date.now() > deadline) {
      throw new Error(
        `Mock was called ${mockFunction.mock.calls.length} time(s), expected at least ${expectedCallCount}`,
      );
    }
    await sleep(POLL_INTERVAL_MS);
  }
}

/**
 * Pauses the test for the given duration.
 *
 * @param durationInMs - How long to wait.
 */
export function sleep(durationInMs: number): Promise<void> {
  return new Promise((resolvePromise) =>
    setTimeout(resolvePromise, durationInMs),
  );
}

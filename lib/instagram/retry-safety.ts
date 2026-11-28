export type InstagramRetrySafetyInput = {
  publishRequestStarted: boolean;
  containerSaveFailed: boolean;
  contentStateSynchronized: boolean;
};

export function canSafelyRetryInstagramFailure(
  input: InstagramRetrySafetyInput
): boolean {
  return (
    !input.publishRequestStarted &&
    !input.containerSaveFailed &&
    input.contentStateSynchronized
  );
}
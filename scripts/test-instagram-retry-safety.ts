import assert from "node:assert/strict";
import { canSafelyRetryInstagramFailure } from "../lib/instagram/retry-safety";

const tests = [
  {
    name: "Pre-publish failure with synchronized content",
    input: {
      publishRequestStarted: false,
      containerSaveFailed: false,
      contentStateSynchronized: true,
    },
    expected: true,
  },
  {
    name: "Publish request already started",
    input: {
      publishRequestStarted: true,
      containerSaveFailed: false,
      contentStateSynchronized: true,
    },
    expected: false,
  },
  {
    name: "Container ID could not be saved",
    input: {
      publishRequestStarted: false,
      containerSaveFailed: true,
      contentStateSynchronized: true,
    },
    expected: false,
  },
  {
    name: "Content state could not be synchronized",
    input: {
      publishRequestStarted: false,
      containerSaveFailed: false,
      contentStateSynchronized: false,
    },
    expected: false,
  },
];

for (const test of tests) {
  const actual = canSafelyRetryInstagramFailure(test.input);

  assert.equal(
    actual,
    test.expected,
    `FAILED: ${test.name}`
  );

  console.log(`PASS: ${test.name}`);
}

console.log("\nAll Instagram retry safety tests passed.");
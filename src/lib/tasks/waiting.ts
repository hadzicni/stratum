/** Says what a task still waits for, such as `still waits for "Order boxes"`. */
export const describeWaiting = (blockers: string[]) =>
  `still waits for ${
    blockers.length === 1 ? `"${blockers[0]}"` : `${blockers.length} others`
  }`;

/** Says how many of the tasks that got done together still wait for others. */
export const describeStillWaiting = (waiting: number, all: number) =>
  waiting === 0
    ? undefined
    : all === 1
      ? "It still waits for another task"
      : `${waiting} of them still ${waiting === 1 ? "waits" : "wait"} for another task`;

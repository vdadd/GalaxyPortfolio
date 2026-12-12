// Bursts of dirt asked for (by a long jump's landing), waiting for
// SprintDust to kick them up on its next frame.
let burst = 0;

/** Kick up a burst of `count` bits of dirt from your feet. */
export function dustBurst(count: number) {
  burst += count;
}

/** How many bits are waiting to burst; hands them over. */
export function takeBurst() {
  const count = burst;
  burst = 0;
  return count;
}

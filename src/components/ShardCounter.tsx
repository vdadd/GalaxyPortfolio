import { allCourses } from "../data/courses";
import { useTravel } from "../store";
import { useShards } from "../utils/shards";

/**
 * Top left: how many star shards you've found, out of how many.
 * It hops when you pick one up, and finding the last one shows a
 * little celebration. (Both are CSS animations, restarted by giving
 * the element a new key each time.)
 */
export function ShardCounter() {
  const started = useTravel((s) => s.started);
  const found = useShards((s) => s.found.length);
  const lastAt = useShards((s) => s.lastAt);
  const total = allCourses().length;
  if (!started) return null;
  const justFound = Number.isFinite(lastAt);
  return (
    <>
      <div
        key={lastAt}
        className={justFound ? "shard-counter hop" : "shard-counter"}
        aria-label={`${found} of ${total} star shards found`}
      >
        <span className="shard-icon" aria-hidden>
          ✦
        </span>
        {found} / {total}
      </div>
      {justFound && found >= total && (
        <div key={`cheer-${lastAt}`} className="shard-cheer" role="status">
          You found every star shard!
        </div>
      )}
    </>
  );
}

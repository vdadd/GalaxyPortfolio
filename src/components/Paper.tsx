/**
 * The parchment behind a scroll (see .paper in index.css): a red
 * strip, a brown rim and the paper itself, each cut to a torn
 * outline. Goes first inside the scroll; only for looks.
 */
export function Paper() {
  return (
    <div className="paper" aria-hidden="true">
      <div className="paper-back" />
      <div className="paper-rim" />
      <div className="paper-face" />
    </div>
  );
}

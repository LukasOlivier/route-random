interface Point {
  x: number;
  y: number;
}

const ARROW_SPACING = 110;
const ARROW_SIZE = 7;
/** Bends make single segments point anywhere, so look this far around. */
const HEADING_SPAN = 6;

/**
 * Arrowheads that point along a path, as [wing, tip, wing] lines. All sizes are
 * in the unit of the given points, normally screen pixels.
 */
export function buildRouteArrows(path: Point[]): Point[][] {
  const distances = [0];
  for (let index = 1; index < path.length; index += 1) {
    const { x, y } = path[index - 1];
    distances.push(
      distances[index - 1] + Math.hypot(path[index].x - x, path[index].y - y),
    );
  }
  const length = distances[distances.length - 1];

  let segment = 1;
  const pointAt = (distance: number): Point => {
    while (segment < path.length - 1 && distances[segment] < distance) {
      segment += 1;
    }
    while (segment > 1 && distances[segment - 1] > distance) segment -= 1;
    const from = path[segment - 1];
    const to = path[segment];
    const segmentLength = distances[segment] - distances[segment - 1];
    const ratio =
      segmentLength === 0
        ? 0
        : (distance - distances[segment - 1]) / segmentLength;
    return {
      x: from.x + (to.x - from.x) * ratio,
      y: from.y + (to.y - from.y) * ratio,
    };
  };

  const arrows: Point[][] = [];
  for (
    let distance = ARROW_SPACING / 2;
    distance < length - HEADING_SPAN;
    distance += ARROW_SPACING
  ) {
    const before = pointAt(distance - HEADING_SPAN);
    const tip = pointAt(distance);
    const after = pointAt(distance + HEADING_SPAN);
    const heading = Math.atan2(after.y - before.y, after.x - before.x);
    const wing = (side: number): Point => ({
      x: tip.x - ARROW_SIZE * Math.cos(heading + (side * Math.PI) / 5),
      y: tip.y - ARROW_SIZE * Math.sin(heading + (side * Math.PI) / 5),
    });
    arrows.push([wing(1), tip, wing(-1)]);
  }
  return arrows;
}

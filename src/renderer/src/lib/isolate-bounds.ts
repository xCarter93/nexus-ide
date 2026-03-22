/**
 * Utilities for dynamic isolate bounding box computation and child layout.
 *
 * Constants:
 * - PADDING: 24px on left, right, and bottom edges
 * - TOP_OFFSET: 30px from top (label clearance)
 * - CHILD_GAP: 24px between horizontally placed children
 * - MIN_WIDTH: 260px (fits one ProjectCard + padding)
 * - MIN_HEIGHT: 160px (fits one ProjectCard + top offset + padding)
 * - DEFAULT_CHILD_W: 200px fallback when node.measured.width is undefined
 * - DEFAULT_CHILD_H: 80px fallback when node.measured.height is undefined
 */

const PADDING = 24;
const TOP_OFFSET = 30;
const CHILD_GAP = 24;
const MIN_WIDTH = 260;
const MIN_HEIGHT = 160;
const DEFAULT_CHILD_W = 200;
const DEFAULT_CHILD_H = 80;

interface NodeLike {
  position: { x: number; y: number };
  measured?: { width?: number; height?: number };
}

/**
 * Compute the tight bounding box for an isolate given its children.
 * Returns { width, height } that should be set on the isolate's style.
 *
 * - Always returns at least MIN_WIDTH x MIN_HEIGHT
 * - Uses node.measured.width/height with fallbacks for unmeasured nodes
 * - Adds PADDING on right and bottom edges
 */
export function computeIsolateBounds(
  children: NodeLike[]
): { width: number; height: number } {
  if (children.length === 0) {
    return { width: MIN_WIDTH, height: MIN_HEIGHT };
  }

  let maxRight = 0;
  let maxBottom = 0;

  for (const child of children) {
    const w = child.measured?.width ?? DEFAULT_CHILD_W;
    const h = child.measured?.height ?? DEFAULT_CHILD_H;
    maxRight = Math.max(maxRight, child.position.x + w + PADDING);
    maxBottom = Math.max(maxBottom, child.position.y + h + PADDING);
  }

  return {
    width: Math.max(MIN_WIDTH, maxRight),
    height: Math.max(MIN_HEIGHT, maxBottom),
  };
}

/**
 * Compute the position for the next programmatically added child node.
 * Places nodes in a left-to-right linear layout:
 * - First child at {x: PADDING, y: TOP_OFFSET}
 * - Subsequent children to the right of the rightmost child + CHILD_GAP
 * - All children share the same y (TOP_OFFSET)
 */
export function getNextLinearPosition(
  existingChildren: NodeLike[]
): { x: number; y: number } {
  if (existingChildren.length === 0) {
    return { x: PADDING, y: TOP_OFFSET };
  }

  let maxRight = 0;
  for (const child of existingChildren) {
    const w = child.measured?.width ?? DEFAULT_CHILD_W;
    maxRight = Math.max(maxRight, child.position.x + w);
  }

  return { x: maxRight + CHILD_GAP, y: TOP_OFFSET };
}

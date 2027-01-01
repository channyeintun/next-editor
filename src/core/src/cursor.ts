/**
 * The cursor track's model: the pointer samples a recording stores, and the
 * target rects and cell anchors that let playback put a sample back on the
 * viewer's layout. types.ts re-exports these for the Recording that carries them.
 */

/**
 * Bounding box for the UI region that a cursor sample was recorded against.
 */
export interface CursorTargetRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * A place in a target's own content, for targets whose content can move under
 * a still pointer. In Monaco it records the one-based line and column of the
 * nearest caret and the offset in text-grid units. Over a terminal it is the
 * written line, the character offset within it, and where inside that
 * character's cell (0–1 each way).
 * Over the whiteboard it is a scene point: `line` and `offset` are the whole
 * scene y and x, `dy` and `dx` their fractions. Only the target's own provider
 * (cursorCellAnchors.ts) reads the numbers.
 */
export interface CursorCellAnchor {
  line: number;
  offset: number;
  dx: number;
  dy: number;
}

/** Distance along one spoken phrase. The text grid or board supplies the
 * visible extent on replay, so no screen pixels are baked into the cue. */
export interface CursorReading {
  progress: number;
  /** Number of UTF-16 columns for one line in the editor. */
  characters?: number;
  /** Width and height of a text label in whiteboard scene units. */
  width?: number;
  height?: number;
}

/**
 * Cursor coordinates relative to a stable UI region. Playback can use this
 * to remap a recorded position onto the current layout.
 */
export interface CursorTargetSnapshot {
  id: string;
  rect: CursorTargetRect;
  x: number;
  y: number;
  /** A single subject to keep readable while pointing. Fractions of this
   * replay surface, so a fitted slide or preview can change size. */
  focusArea?: CursorTargetRect;
  reading?: CursorReading;
  /** Replay resolves a content anchor before the pixel offset. */
  cell?: CursorCellAnchor;
}

export type CursorCoordinateSpace = "viewport" | "root";

export interface CursorTweenEndpoint {
  x: number;
  y: number;
  visible: boolean;
  coordinateSpace?: CursorCoordinateSpace;
  target?: CursorTargetSnapshot;
}

export interface CursorTweenSnapshot {
  from: CursorTweenEndpoint;
  to: CursorTweenEndpoint;
  progress: number;
}

/**
 * Mouse cursor position. New recordings use root-relative pixels; older
 * recordings omit coordinateSpace and remain viewport-relative.
 */
export interface MouseCursorPosition {
  x: number;
  y: number;
  visible: boolean; // Whether cursor is within editor bounds
  coordinateSpace?: CursorCoordinateSpace;
  /** Deliberate, button-up guidance, distinct from hovering or operating controls. */
  pointing?: "moving" | "rest" | "ring";
  flags?: number;
  hover?: string | null;
  angle?: number;
  pressure?: number;
  target?: CursorTargetSnapshot;
  tween?: CursorTweenSnapshot;
}

/**
 * Lightweight cursor sample used for smooth fake-cursor playback.
 */
export interface CursorRecordingEvent extends MouseCursorPosition {
  timestamp: number;
}

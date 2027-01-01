import * as z from "zod";
import type { CursorTargetRect } from "../core/src/cursor";

const fraction = z.number().finite().min(0).max(1);
export const focusSpotSchema = z.strictObject({ x: fraction, y: fraction });
export const focusRegionSchema = focusSpotSchema
  .extend({ width: fraction.positive(), height: fraction.positive() })
  .refine(
    ({ x, y, width, height }) => x + width <= 1 && y + height <= 1,
    "The whole focus area must fit inside the target",
  );

export const surfacePointTargetSchema = z.strictObject({
  id: z.string().trim().min(1).max(512),
  region: focusRegionSchema.optional(),
});
export type SurfacePointTarget = z.infer<typeof surfacePointTargetSchema>;

export function focusArea({
  x,
  y,
  width,
  height,
}: z.infer<typeof focusRegionSchema>): CursorTargetRect {
  return { left: x, top: y, width, height };
}

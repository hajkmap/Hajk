import { z } from "zod";

import {
  AvailabilityOptionsSchema,
  VisibleForGroupsSchema,
} from "./availability.schemas.ts";

const GroupTypeSchema = z.enum(["Layer", "Search"]);

/** A layer a new group starts with: in a layer group's tree, or a search layer. */
const GroupLayerSchema = z.object({
  layerId: z.string().min(1, "Layer ID is required"),
});

export const GroupCreateSchema = z.object({
  name: z.string().min(1, "Group name is required"),
  internalName: z.string().optional(),
  type: GroupTypeSchema.default("Layer"),
  locked: z.boolean().default(false),
  options: AvailabilityOptionsSchema.optional(),
  visibleForGroups: VisibleForGroupsSchema.optional(),
  layers: z.array(GroupLayerSchema).optional(),
});

/** A group's own fields; a layer group's content is saved with its tree. */
export const GroupUpdateSchema = z.object({
  name: z.string().min(1, "Group name is required").optional(),
  internalName: z.string().optional(),
  type: GroupTypeSchema.optional(),
  locked: z.boolean().optional(),
  options: AvailabilityOptionsSchema.optional(),
  visibleForGroups: VisibleForGroupsSchema.optional(),
});

export type GroupCreateInput = z.infer<typeof GroupCreateSchema>;
export type GroupUpdateInput = z.infer<typeof GroupUpdateSchema>;

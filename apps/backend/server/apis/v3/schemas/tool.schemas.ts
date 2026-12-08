import { z } from "zod";

import { VisibleForGroupsSchema } from "./availability.schemas.ts";

const ToolsOnMapsSchema = z.object({
  mapName: z.string().min(1, "Map name is required"),
  toolId: z.number().min(1, "Tool ID is required"),
  index: z.number().default(0),
  options: z.record(z.string(), z.unknown()).default({}),
});

export const ToolCreateSchema = z.object({
  type: z.string().min(1, "Tool type is required"),
  options: z.record(z.string(), z.unknown()).default({}),
  visibleForGroups: VisibleForGroupsSchema.optional(),
  locked: z.boolean().default(false),
  maps: z.array(ToolsOnMapsSchema).optional(),
});

export const ToolsOnMapsCreateSchema = z.object({
  mapName: z.string().min(1, "Map name is required"),
  toolId: z.number().min(1, "Tool ID is required"),
  index: z.number().default(0),
  options: z.record(z.string(), z.unknown()).default({}),
});

export const ToolUpdateSchema = z.object({
  type: z.string().min(1, "Tool type is required").optional(),
  options: z.record(z.string(), z.unknown()).optional(),
  visibleForGroups: VisibleForGroupsSchema.optional(),
  locked: z.boolean().optional(),
  maps: z.array(ToolsOnMapsSchema).optional(),
});

export const ToolsOnMapsUpdateSchema = z.object({
  mapName: z.string().min(1, "Map name is required").optional(),
  toolId: z.number().min(1, "Tool ID is required").optional(),
  index: z.number().optional(),
  options: z.record(z.string(), z.unknown()).optional(),
});

export type ToolCreateInput = z.infer<typeof ToolCreateSchema>;
export type ToolsOnMapsCreateInput = z.infer<typeof ToolsOnMapsCreateSchema>;
export type ToolUpdateInput = z.infer<typeof ToolUpdateSchema>;
export type ToolsOnMapsUpdateInput = z.infer<typeof ToolsOnMapsUpdateSchema>;

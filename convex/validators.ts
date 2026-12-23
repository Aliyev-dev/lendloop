import { v } from "convex/values";

// Single source of truth for the allowed values. The schema, the functions and
// the UI all import from here, so the lists cannot drift apart.
export const CATEGORIES = [
  "power tools",
  "hand tools",
  "garden",
  "kitchen",
  "camping",
  "other",
] as const;
export const CONDITIONS = ["new", "good", "fair", "worn"] as const;

export type Category = (typeof CATEGORIES)[number];
export type Condition = (typeof CONDITIONS)[number];

export const categoryValidator = v.union(
  ...CATEGORIES.map((category) => v.literal(category)),
);
export const conditionValidator = v.union(
  ...CONDITIONS.map((condition) => v.literal(condition)),
);
export const roleValidator = v.union(v.literal("admin"), v.literal("user"));
export const loanStatusValidator = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("returned"),
);
export const eventStatusValidator = v.union(
  v.literal("pending"),
  v.literal("sent"),
  v.literal("failed"),
);

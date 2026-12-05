export type AppMode = "single" | "multi";

export function getAppMode(): AppMode {
  return process.env.APP_MODE?.trim().toLowerCase() === "multi"
    ? "multi"
    : "single";
}

export const MULTI_MODE_LIMITS = {
  maxRoomsPerIpPerHour: 3,
  maxGoalsPerRoom: 100,
  maxPhotosPerGoal: 3,
} as const;

export const SINGLE_MODE_LIMITS = {
  maxPhotosPerGoal: 6,
} as const;

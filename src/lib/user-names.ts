import type { UserNames } from "./types";

export function getUserNames(): UserNames {
  return {
    user1: process.env.USER1_NAME?.trim() || "User 1",
    user2: process.env.USER2_NAME?.trim() || "User 2",
  };
}

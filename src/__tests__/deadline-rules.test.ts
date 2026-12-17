import { describe, expect, it } from "vitest";
import {
  addDaysToDateStr,
  canDeleteGoal,
  canEditTargetDate,
  formatCountdownLabel,
  getCountdownDiffDays,
  isGoalOverdue,
  isGoalRecentlyDoneOrActive,
  isSameDayTargetLocked,
  resolveClientDateNow,
  toLocalDateStr,
} from "@/lib/deadline-rules";
import { addDaysToDate } from "@/lib/types";
import { sanitizeRecurDays } from "@/lib/validation";

const NOW = new Date("2026-12-06T12:00:00");
const TEN_DAYS_AGO = new Date("2026-11-26T12:00:00");
const TWO_DAYS_AGO = new Date("2026-12-04T12:00:00");

describe("deadline, reschedule-lock, and anti-escape delete rules", () => {
  it("computes overdue status and local date extensions accurately", () => {
    expect(addDaysToDateStr(3, NOW)).toBe("2026-12-09");
    expect(
      isGoalOverdue(
        { kind: "timeline", targetDate: "2026-12-05", status: "in_progress" },
        NOW,
      ),
    ).toBe(true);
    expect(
      isGoalOverdue(
        { kind: "timeline", targetDate: "2026-12-06", status: "in_progress" },
        NOW,
      ),
    ).toBe(false);
    expect(
      isGoalOverdue(
        { kind: "timeline", targetDate: "2026-12-01", status: "done" },
        NOW,
      ),
    ).toBe(false);
    expect(
      isGoalOverdue(
        { kind: "bucket", targetDate: "2026-12-01", status: "dreaming" },
        NOW,
      ),
    ).toBe(false);
  });

  it("locks target date changes on target day only for solo goals created 7+ days ago", () => {
    const lockedToday = {
      kind: "timeline" as const,
      owner: "user2" as const,
      targetDate: "2026-12-06",
      status: "in_progress" as const,
      penaltyStatus: "none" as const,
      createdAt: TEN_DAYS_AGO,
    };

    expect(isSameDayTargetLocked(lockedToday, "user2", NOW)).toBe(true);
    expect(
      canEditTargetDate(lockedToday, "2026-12-10", "user2", NOW).allowed,
    ).toBe(false);
    // Same date is a non-date edit (title/notes), so allowed
    expect(
      canEditTargetDate(lockedToday, "2026-12-06", "user2", NOW).allowed,
    ).toBe(true);

    // Created within the last 7 days -> allowed to adjust even on target day
    const freshGoal = { ...lockedToday, createdAt: TWO_DAYS_AGO };
    expect(isSameDayTargetLocked(freshGoal, "user2", NOW)).toBe(false);
    expect(
      canEditTargetDate(freshGoal, "2026-12-10", "user2", NOW).allowed,
    ).toBe(true);

    // Shared duo goal -> always allowed
    const duoGoal = { ...lockedToday, owner: "both" as const };
    expect(
      canEditTargetDate(duoGoal, "2026-12-10", "user2", NOW).allowed,
    ).toBe(true);

    // Overdue goal (already past deadline) -> free choice to extend when no penalty active
    const overdueGoal = { ...lockedToday, targetDate: "2026-12-05" };
    expect(
      canEditTargetDate(overdueGoal, "2026-12-13", "user2", NOW).allowed,
    ).toBe(true);

    // Active penalty -> target date locked until settled
    const penalizedGoal = {
      ...overdueGoal,
      penaltyStatus: "assigned" as const,
    };
    expect(
      canEditTargetDate(penalizedGoal, "2026-12-13", "user2", NOW).allowed,
    ).toBe(false);
  });

  it("locks delete for overdue solo owner while allowing partner override and duo deletion", () => {
    const overdueSolo = {
      kind: "timeline" as const,
      owner: "user2" as const,
      targetDate: "2026-12-05",
      status: "in_progress" as const,
      penaltyStatus: "none" as const,
      createdAt: TEN_DAYS_AGO,
    };

    // Owner cannot delete past deadline
    expect(canDeleteGoal(overdueSolo, "user2", NOW).allowed).toBe(false);
    // Partner CAN delete/forgive
    expect(canDeleteGoal(overdueSolo, "user1", NOW).allowed).toBe(true);

    // Active penalty keeps delete locked for owner even if targetDate was in the future
    const activePenaltyFuture = {
      ...overdueSolo,
      targetDate: "2026-12-20",
      penaltyStatus: "pending" as const,
    };
    expect(canDeleteGoal(activePenaltyFuture, "user2", NOW).allowed).toBe(
      false,
    );
    expect(canDeleteGoal(activePenaltyFuture, "user1", NOW).allowed).toBe(true);

    // Once extended (future date + no penalty), owner can delete again
    const extendedClean = {
      ...overdueSolo,
      targetDate: "2026-12-13",
      penaltyStatus: "none" as const,
    };
    expect(canDeleteGoal(extendedClean, "user2", NOW).allowed).toBe(true);

    // Duo goals are always deletable even when overdue
    const overdueDuo = { ...overdueSolo, owner: "both" as const };
    expect(canDeleteGoal(overdueDuo, "user1", NOW).allowed).toBe(true);
    expect(canDeleteGoal(overdueDuo, "user2", NOW).allowed).toBe(true);
  });

  it("supports daily and weekly recurring date calculations", () => {
    expect(sanitizeRecurDays(1)).toBe(1);
    expect(sanitizeRecurDays(7)).toBe(7);
    expect(sanitizeRecurDays(0)).toBeNull();
    expect(sanitizeRecurDays(400)).toBeNull();
    expect(addDaysToDate("2026-12-06", 7, NOW)).toBe("2026-12-13");
    expect(addDaysToDate("2026-12-31", 1, NOW)).toBe("2027-01-01");
  });

  it("accepts +/- 1 day client timezone offsets and rejects spoofed distant dates", () => {
    const serverUtc = new Date("2026-12-06T20:00:00Z"); // already Dec 7 in Mumbai (+05:30)
    expect(toLocalDateStr(resolveClientDateNow("2026-12-07", serverUtc))).toBe(
      "2026-12-07",
    );
    expect(toLocalDateStr(resolveClientDateNow("2026-12-05", serverUtc))).toBe(
      "2026-12-05",
    );
    // Spoofed date outside +/- 1 day falls back to server UTC date
    const fallback = resolveClientDateNow("2099-01-01", serverUtc);
    expect(fallback.getTime()).toBe(serverUtc.getTime());
    const invalidFallback = resolveClientDateNow("2026-02-30", serverUtc);
    expect(invalidFallback.getTime()).toBe(serverUtc.getTime());
  });

  it("formats countdown labels accurately using calendar dates without a +1 day shift", () => {
    const morning = new Date("2026-12-17T08:15:00");
    const lateNight = new Date("2026-12-17T23:50:00");

    expect(getCountdownDiffDays("2026-12-17", morning)).toBe(0);
    expect(formatCountdownLabel("2026-12-17", morning)).toBe("Due today");
    expect(formatCountdownLabel("2026-12-17", lateNight)).toBe("Due today");

    expect(formatCountdownLabel("2026-12-18", morning)).toBe("1d left");
    expect(formatCountdownLabel("2026-12-16", morning)).toBe("1d past");
    expect(formatCountdownLabel("2026-12-20", lateNight)).toBe("3d left");
    expect(formatCountdownLabel(null, morning)).toBeNull();
    expect(formatCountdownLabel("2026-02-30", morning)).toBeNull();
  });

  it("hides done goals older than 14 days while keeping active and recent wins", () => {
    const now = new Date("2026-12-17T12:00:00Z");

    expect(
      isGoalRecentlyDoneOrActive(
        { status: "in_progress", completedAt: null, updatedAt: "2026-10-01T00:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      isGoalRecentlyDoneOrActive(
        { status: "dreaming", completedAt: null, updatedAt: "2026-10-01T00:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      isGoalRecentlyDoneOrActive(
        { status: "done", completedAt: "2026-12-15T12:00:00Z", updatedAt: "2026-12-15T12:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      isGoalRecentlyDoneOrActive(
        { status: "done", completedAt: "2026-12-03T12:00:00Z", updatedAt: "2026-12-16T00:00:00Z" },
        now,
      ),
    ).toBe(false);
    expect(
      isGoalRecentlyDoneOrActive(
        { status: "done", completedAt: null, updatedAt: "2026-12-01T12:00:00Z" },
        now,
      ),
    ).toBe(false);
  });
});

import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable("rooms", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  user1Name: text("user1_name").notNull(),
  user2Name: text("user2_name").notNull(),
  user1PasscodeHash: text("user1_passcode_hash").notNull(),
  user2PasscodeHash: text("user2_passcode_hash").notNull(),
  recoveryKeyHash: text("recovery_key_hash").notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  lastActiveAt: integer("last_active_at", { mode: "timestamp_ms" }).notNull(),
});

export const goals = sqliteTable("goals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roomId: integer("room_id").references(() => rooms.id, { onDelete: "cascade" }),
  kind: text("kind", { enum: ["timeline", "bucket"] }).notNull(),
  title: text("title").notNull(),
  notes: text("notes").notNull().default(""),
  category: text("category", {
    enum: ["travel", "creative", "productive", "growth", "health", "misc"],
  }).notNull(),
  horizon: text("horizon", {
    enum: ["this_month", "3_months", "6_months", "this_year"],
  }),
  targetDate: text("target_date"),
  owner: text("owner", { enum: ["both", "user1", "user2"] })
    .notNull()
    .default("both"),
  completionMode: text("completion_mode", { enum: ["together", "each"] })
    .notNull()
    .default("together"),
  recurMonths: integer("recur_months"),
  recurDays: integer("recur_days"),
  status: text("status", { enum: ["dreaming", "in_progress", "done"] })
    .notNull()
    .default("dreaming"),
  isArchived: integer("is_archived", { mode: "boolean" })
    .notNull()
    .default(false),
  createdBy: text("created_by", { enum: ["user1", "user2"] }).notNull(),
  completedBy: text("completed_by", { enum: ["user1", "user2"] }),
  completedAt: integer("completed_at", { mode: "timestamp_ms" }),
  memoryNote: text("memory_note"),
  penaltyStatus: text("penalty_status", {
    enum: ["none", "pending", "assigned"],
  })
    .notNull()
    .default("none"),
  penaltyText: text("penalty_text"),
  penaltyBy: text("penalty_by", { enum: ["user1", "user2"] }),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const goalSteps = sqliteTable("goal_steps", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  goalId: integer("goal_id")
    .notNull()
    .references(() => goals.id, { onDelete: "cascade" }),
  label: text("label").notNull(),
  isDone: integer("is_done", { mode: "boolean" }).notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const goalPhotos = sqliteTable("goal_photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  goalId: integer("goal_id")
    .notNull()
    .references(() => goals.id, { onDelete: "cascade" }),
  mimeType: text("mime_type").notNull(),
  data: text("data").notNull(),
  caption: text("caption").notNull().default(""),
  uploadedBy: text("uploaded_by", { enum: ["user1", "user2"] }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const authAttempts = sqliteTable("auth_attempts", {
  ipHash: text("ip_hash").primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  lockedUntil: integer("locked_until", { mode: "timestamp_ms" }),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const roomCreations = sqliteTable("room_creations", {
  ipHash: text("ip_hash").primaryKey(),
  count: integer("count").notNull().default(0),
  windowResetAt: integer("window_reset_at", { mode: "timestamp_ms" }).notNull(),
});

export const appMeta = sqliteTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export const quotes = sqliteTable("quotes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  text: text("text").notNull(),
  category: text("category", {
    enum: ["ambition", "writing", "slowness", "consistency", "grounding"],
  })
    .notNull()
    .default("grounding"),
  author: text("author").notNull().default(""),
  imageMimeType: text("image_mime_type"),
  imageData: text("image_data"),
  isFavorite: integer("is_favorite", { mode: "boolean" })
    .notNull()
    .default(false),
  createdBy: text("created_by", { enum: ["user1", "user2"] })
    .notNull()
    .default("user1"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const analysisHistory = sqliteTable("analysis_history", {
  id: text("id").primaryKey(),
  urgencyScore: integer("urgency_score").notNull(),
  manipulationTriggers: text("manipulation_triggers").notNull(),
  socraticCards: text("socratic_cards").notNull(),
  audioExplainerScript: text("audio_explainer_script").notNull(),
  language: text("language", { enum: ["ur", "en"] }).notNull(),
  source: text("source", {
    enum: ["full_pipeline", "local_model", "offline_heuristic"],
  }).notNull(),
  transcript: text("transcript"),
  status: text("status", { enum: ["pending", "complete"] }).notNull().default("complete"),
  queueId: text("queue_id"),
  createdAt: integer("created_at").notNull(),
  updatedAt: integer("updated_at").notNull(),
});

export type AnalysisHistoryRow = typeof analysisHistory.$inferSelect;
export type NewAnalysisHistoryRow = typeof analysisHistory.$inferInsert;

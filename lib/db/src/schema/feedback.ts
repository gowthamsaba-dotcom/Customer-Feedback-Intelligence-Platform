import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { productsTable } from "./products";
import { feedbackUploadsTable } from "./uploads";

export const sentimentEnum = pgEnum("sentiment", ["positive", "neutral", "negative"]);

export const feedbackItemsTable = pgTable("feedback_items", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => productsTable.id, { onDelete: "cascade" }),
  uploadId: integer("upload_id").notNull().references(() => feedbackUploadsTable.id, { onDelete: "cascade" }),
  text: text("text").notNull(),
  sentiment: sentimentEnum("sentiment"),
  category: text("category"),
  summary: text("summary"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertFeedbackItemSchema = createInsertSchema(feedbackItemsTable).omit({ id: true, createdAt: true });
export type InsertFeedbackItem = z.infer<typeof insertFeedbackItemSchema>;
export type FeedbackItem = typeof feedbackItemsTable.$inferSelect;

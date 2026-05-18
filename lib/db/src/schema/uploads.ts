import { pgTable, serial, text, integer, timestamp, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { productsTable } from "./products";

export const uploadStatusEnum = pgEnum("upload_status", ["pending", "processing", "completed", "failed"]);

export const feedbackUploadsTable = pgTable("feedback_uploads", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").notNull().references(() => productsTable.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  status: uploadStatusEnum("status").notNull().default("pending"),
  rowCount: integer("row_count").notNull().default(0),
  processedCount: integer("processed_count").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertFeedbackUploadSchema = createInsertSchema(feedbackUploadsTable).omit({ id: true, status: true, processedCount: true, createdAt: true });
export type InsertFeedbackUpload = z.infer<typeof insertFeedbackUploadSchema>;
export type FeedbackUpload = typeof feedbackUploadsTable.$inferSelect;

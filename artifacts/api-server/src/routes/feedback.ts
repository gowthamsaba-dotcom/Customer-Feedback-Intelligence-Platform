import { Router, type IRouter } from "express";
import { eq, desc, count, sql } from "drizzle-orm";
import { db, feedbackItemsTable, feedbackUploadsTable } from "@workspace/db";
import {
  ListFeedbackItemsParams,
  ListFeedbackItemsResponse,
  GetDashboardParams,
  GetDashboardResponse,
  GetFeedbackByCategoryParams,
  GetFeedbackByCategoryResponse,
  GetSentimentTrendParams,
  GetSentimentTrendResponse,
} from "@workspace/api-zod";

function serializeDate(d: any) {
  return d instanceof Date ? d.toISOString() : d;
}
function serializeItem(item: any) {
  return { ...item, createdAt: serializeDate(item.createdAt) };
}
function serializeUpload(u: any) {
  return { ...u, createdAt: serializeDate(u.createdAt) };
}

const router: IRouter = Router();

router.get("/products/:productId/feedback", async (req, res): Promise<void> => {
  const params = ListFeedbackItemsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const items = await db
    .select()
    .from(feedbackItemsTable)
    .where(eq(feedbackItemsTable.productId, params.data.productId))
    .orderBy(desc(feedbackItemsTable.createdAt));
  res.json(ListFeedbackItemsResponse.parse(items.map(serializeItem)));
});

router.get("/products/:productId/dashboard", async (req, res): Promise<void> => {
  const params = GetDashboardParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { productId } = params.data;

  const [{ totalFeedback }] = await db
    .select({ totalFeedback: count() })
    .from(feedbackItemsTable)
    .where(eq(feedbackItemsTable.productId, productId));

  const [{ totalUploads }] = await db
    .select({ totalUploads: count() })
    .from(feedbackUploadsTable)
    .where(eq(feedbackUploadsTable.productId, productId));

  const sentimentRows = await db
    .select({ sentiment: feedbackItemsTable.sentiment, cnt: count() })
    .from(feedbackItemsTable)
    .where(eq(feedbackItemsTable.productId, productId))
    .groupBy(feedbackItemsTable.sentiment);

  const sentimentBreakdown = { positive: 0, neutral: 0, negative: 0 };
  for (const row of sentimentRows) {
    if (row.sentiment === "positive") sentimentBreakdown.positive = Number(row.cnt);
    else if (row.sentiment === "neutral") sentimentBreakdown.neutral = Number(row.cnt);
    else if (row.sentiment === "negative") sentimentBreakdown.negative = Number(row.cnt);
  }

  const recentUploads = await db
    .select()
    .from(feedbackUploadsTable)
    .where(eq(feedbackUploadsTable.productId, productId))
    .orderBy(desc(feedbackUploadsTable.createdAt))
    .limit(5);

  const summary = {
    totalFeedback: Number(totalFeedback),
    totalUploads: Number(totalUploads),
    sentimentBreakdown,
    recentUploads: recentUploads.map(serializeUpload),
  };

  res.json(GetDashboardResponse.parse(summary));
});

router.get("/products/:productId/feedback-by-category", async (req, res): Promise<void> => {
  const params = GetFeedbackByCategoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const rows = await db
    .select({ category: feedbackItemsTable.category, cnt: count() })
    .from(feedbackItemsTable)
    .where(eq(feedbackItemsTable.productId, params.data.productId))
    .groupBy(feedbackItemsTable.category);

  const result = rows
    .filter((r) => r.category != null)
    .map((r) => ({ category: r.category!, count: Number(r.cnt) }));

  res.json(GetFeedbackByCategoryResponse.parse(result));
});

router.get("/products/:productId/sentiment-trend", async (req, res): Promise<void> => {
  const params = GetSentimentTrendParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db.execute(sql`
    SELECT
      TO_CHAR(created_at, 'YYYY-MM-DD') as date,
      COUNT(*) FILTER (WHERE sentiment = 'positive') as positive,
      COUNT(*) FILTER (WHERE sentiment = 'neutral') as neutral,
      COUNT(*) FILTER (WHERE sentiment = 'negative') as negative
    FROM feedback_items
    WHERE product_id = ${params.data.productId}
    GROUP BY TO_CHAR(created_at, 'YYYY-MM-DD')
    ORDER BY date
  `);

  const trend = rows.rows.map((r: any) => ({
    date: r.date,
    positive: Number(r.positive),
    neutral: Number(r.neutral),
    negative: Number(r.negative),
  }));

  res.json(GetSentimentTrendResponse.parse(trend));
});

export default router;

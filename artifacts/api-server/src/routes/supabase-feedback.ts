import { Router, type IRouter } from "express";
import {
  testConnection,
  insertFeedback,
  insertFeedbackBatch,
  insertFeedbackAnalysis,
  getFeedbackById,
  getFeedbacksByProduct,
  getAnalysisForFeedback,
  getFeedbackWithAnalysis,
  type InsertFeedback,
  type InsertFeedbackAnalysis,
} from "../lib/supabase";

const router: IRouter = Router();

router.get("/supabase/health", async (req, res): Promise<void> => {
  try {
    await testConnection();
    res.json({ status: "ok", message: "Supabase connection successful" });
  } catch (err: any) {
    req.log.error({ err }, "Supabase health check failed");
    res.status(503).json({ status: "error", message: err.message });
  }
});

router.post("/supabase/feedbacks", async (req, res): Promise<void> => {
  const { feedback_id, product_name, feedback_text, feedback_source, created_date, rating } = req.body;
  if (!feedback_id || !product_name || !feedback_text || !feedback_source || !created_date) {
    res.status(400).json({ error: "Missing required fields: feedback_id, product_name, feedback_text, feedback_source, created_date" });
    return;
  }
  try {
    const row = await insertFeedback({ feedback_id, product_name, feedback_text, feedback_source, created_date, rating: rating ?? null });
    res.status(201).json(row);
  } catch (err: any) {
    req.log.error({ err }, "Failed to insert feedback");
    res.status(500).json({ error: err.message });
  }
});

router.post("/supabase/feedbacks/batch", async (req, res): Promise<void> => {
  const { items } = req.body as { items: InsertFeedback[] };
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: "Body must have a non-empty 'items' array" });
    return;
  }
  for (const item of items) {
    if (!item.feedback_id || !item.product_name || !item.feedback_text || !item.feedback_source || !item.created_date) {
      res.status(400).json({ error: "Each item must have: feedback_id, product_name, feedback_text, feedback_source, created_date" });
      return;
    }
  }
  try {
    const rows = await insertFeedbackBatch(items);
    res.status(201).json({ inserted: rows.length, items: rows });
  } catch (err: any) {
    req.log.error({ err }, "Failed to batch insert feedbacks");
    res.status(500).json({ error: err.message });
  }
});

router.get("/supabase/feedbacks/:feedbackId", async (req, res): Promise<void> => {
  const { feedbackId } = req.params;
  try {
    const row = await getFeedbackById(feedbackId);
    if (!row) {
      res.status(404).json({ error: "Feedback not found" });
      return;
    }
    res.json(row);
  } catch (err: any) {
    req.log.error({ err }, "Failed to fetch feedback");
    res.status(500).json({ error: err.message });
  }
});

router.get("/supabase/products/:productName/feedbacks", async (req, res): Promise<void> => {
  const { productName } = req.params;
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Number(req.query.offset) || 0;
  const withAnalysis = req.query.withAnalysis === "true";
  try {
    if (withAnalysis) {
      const result = await getFeedbackWithAnalysis(productName, limit, offset);
      res.json(result);
    } else {
      const result = await getFeedbacksByProduct(productName, limit, offset);
      res.json(result);
    }
  } catch (err: any) {
    req.log.error({ err }, "Failed to fetch feedbacks by product");
    res.status(500).json({ error: err.message });
  }
});

router.post("/supabase/feedback-analysis", async (req, res): Promise<void> => {
  const { feedback_id, sentiment, category, subcategory, priority, feature_request, ai_summary, confidence_score } = req.body;
  if (!feedback_id) {
    res.status(400).json({ error: "Missing required field: feedback_id" });
    return;
  }
  try {
    const row = await insertFeedbackAnalysis({
      feedback_id,
      sentiment: sentiment ?? null,
      category: category ?? null,
      subcategory: subcategory ?? null,
      priority: priority ?? null,
      feature_request: feature_request ?? null,
      ai_summary: ai_summary ?? null,
      confidence_score: confidence_score ?? null,
    } as InsertFeedbackAnalysis);
    res.status(201).json(row);
  } catch (err: any) {
    req.log.error({ err }, "Failed to insert feedback analysis");
    res.status(500).json({ error: err.message });
  }
});

router.get("/supabase/feedback-analysis/:feedbackId", async (req, res): Promise<void> => {
  const { feedbackId } = req.params;
  try {
    const row = await getAnalysisForFeedback(feedbackId);
    if (!row) {
      res.status(404).json({ error: "Analysis not found for this feedback_id" });
      return;
    }
    res.json(row);
  } catch (err: any) {
    req.log.error({ err }, "Failed to fetch feedback analysis");
    res.status(500).json({ error: err.message });
  }
});

export default router;

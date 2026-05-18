import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { batchProcessWithSSE } from "@workspace/integrations-openai-ai-server/batch";
import { supabase, type InsertFeedbackAnalysis } from "../lib/supabase";

const router: IRouter = Router();

type AnalysisResult = {
  sentiment: string;
  category: string;
  subcategory: string;
  priority: string;
  feature_request: boolean;
  ai_summary: string;
  confidence_score: number;
};

const SYSTEM_PROMPT = `You are a customer feedback analyst. Analyze the given feedback text and return a JSON object with exactly these fields:

- sentiment: one of "positive", "neutral", "negative"
- category: short category label (e.g. "UX", "Performance", "Pricing", "Support", "Feature Request", "Bug Report", "Onboarding", "Documentation", "Integration", "Other")
- subcategory: more specific label within the category (e.g. "Navigation", "Load Time", "Checkout Flow")
- priority: one of "low", "medium", "high", "critical" — based on impact and urgency implied in the feedback
- feature_request: true if the feedback explicitly or implicitly requests a new feature, false otherwise
- ai_summary: a concise 1-2 sentence neutral summary of the feedback
- confidence_score: a float between 0.0 and 1.0 representing your confidence in the analysis

Respond ONLY with valid JSON. No explanation, no markdown, no code fences.`;

async function analyzeFeedback(feedbackText: string): Promise<AnalysisResult> {
  const response = await openai.chat.completions.create({
    model: "gpt-5-mini",
    max_completion_tokens: 512,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `Feedback: ${feedbackText}` },
    ],
    response_format: { type: "json_object" },
  });

  const raw = response.choices[0]?.message?.content ?? "{}";
  const parsed = JSON.parse(raw);

  return {
    sentiment: String(parsed.sentiment ?? "neutral"),
    category: String(parsed.category ?? "Other"),
    subcategory: String(parsed.subcategory ?? ""),
    priority: String(parsed.priority ?? "medium"),
    feature_request: Boolean(parsed.feature_request ?? false),
    ai_summary: String(parsed.ai_summary ?? ""),
    confidence_score: Math.min(1, Math.max(0, Number(parsed.confidence_score ?? 0.8))),
  };
}

// POST /api/supabase/analyze
// Body: { productName: string } | { feedbackIds: string[] }
// Returns SSE stream
router.post("/supabase/analyze", async (req, res): Promise<void> => {
  const { productName, feedbackIds } = req.body as {
    productName?: string;
    feedbackIds?: string[];
  };

  if (!productName && (!feedbackIds || feedbackIds.length === 0)) {
    res.status(400).json({ error: "Provide productName or feedbackIds" });
    return;
  }

  // Set up SSE
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");

  const send = (data: object) => res.write(`data: ${JSON.stringify(data)}\n\n`);

  try {
    // 1. Fetch feedbacks to process
    send({ type: "status", message: "Fetching feedbacks…", progress: 0 });

    let feedbacks: { feedback_id: string; feedback_text: string }[] = [];

    if (feedbackIds && feedbackIds.length > 0) {
      const { data, error } = await supabase
        .from("feedbacks")
        .select("feedback_id, feedback_text")
        .in("feedback_id", feedbackIds);
      if (error) throw new Error(`Failed to fetch feedbacks: ${error.message}`);
      feedbacks = data ?? [];
    } else {
      const { data, error } = await supabase
        .from("feedbacks")
        .select("feedback_id, feedback_text")
        .eq("product_name", productName!);
      if (error) throw new Error(`Failed to fetch feedbacks: ${error.message}`);
      feedbacks = data ?? [];
    }

    if (feedbacks.length === 0) {
      send({ type: "done", processed: 0, skipped: 0, failed: 0, total: 0 });
      res.end();
      return;
    }

    // 2. Find which feedback_ids already have analysis (skip duplicates)
    send({ type: "status", message: "Checking for existing analysis…", progress: 2 });
    const allIds = feedbacks.map((f) => f.feedback_id);
    const { data: existing } = await supabase
      .from("feedback_analysis")
      .select("feedback_id")
      .in("feedback_id", allIds);

    const alreadyProcessed = new Set((existing ?? []).map((r: any) => r.feedback_id));
    const toProcess = feedbacks.filter((f) => !alreadyProcessed.has(f.feedback_id));
    const skippedCount = feedbacks.length - toProcess.length;

    send({
      type: "status",
      message: `${toProcess.length} to analyze, ${skippedCount} already done`,
      progress: 5,
      total: toProcess.length,
      skipped: skippedCount,
    });

    if (toProcess.length === 0) {
      send({ type: "done", processed: 0, skipped: skippedCount, failed: 0, total: feedbacks.length });
      res.end();
      return;
    }

    // 3. Process with SSE progress
    let processed = 0;
    let failed = 0;

    await batchProcessWithSSE(
      toProcess,
      async (item) => {
        const analysis = await analyzeFeedback(item.feedback_text);
        const row: InsertFeedbackAnalysis = {
          feedback_id: item.feedback_id,
          ...analysis,
        };
        const { error } = await supabase.from("feedback_analysis").insert(row);
        if (error) throw new Error(`Supabase insert failed: ${error.message}`);
        return analysis;
      },
      (event) => {
        if (event.type === "item_complete") {
          processed++;
          const progress = Math.round(5 + (processed / toProcess.length) * 90);
          send({
            type: "item_done",
            feedback_id: toProcess[event.index]?.feedback_id,
            analysis: event.result,
            processed,
            total: toProcess.length,
            progress,
          });
        } else if (event.type === "item_error") {
          failed++;
          send({
            type: "item_error",
            feedback_id: toProcess[event.index]?.feedback_id,
            error: event.error,
            processed,
            failed,
            total: toProcess.length,
          });
        }
      },
      { concurrency: 3, retries: 3 }
    );

    send({
      type: "done",
      processed,
      skipped: skippedCount,
      failed,
      total: feedbacks.length,
      progress: 100,
    });
    res.end();
  } catch (err: any) {
    req.log.error({ err }, "AI analysis failed");
    send({ type: "error", message: err.message });
    res.end();
  }
});

// GET /api/supabase/analyze/status?productName=...
// Returns count of pending (no analysis yet) vs processed
router.get("/supabase/analyze/status", async (req, res): Promise<void> => {
  const { productName } = req.query as { productName?: string };
  if (!productName) {
    res.status(400).json({ error: "productName query param required" });
    return;
  }
  try {
    const { data: feedbacks, error: fbErr } = await supabase
      .from("feedbacks")
      .select("feedback_id")
      .eq("product_name", productName);
    if (fbErr) throw new Error(fbErr.message);

    const allIds = (feedbacks ?? []).map((f: any) => f.feedback_id);
    const { data: analysed, error: anErr } = await supabase
      .from("feedback_analysis")
      .select("feedback_id")
      .in("feedback_id", allIds);
    if (anErr) throw new Error(anErr.message);

    const total = allIds.length;
    const done = (analysed ?? []).length;
    res.json({ total, done, pending: total - done });
  } catch (err: any) {
    req.log.error({ err }, "Failed to get analysis status");
    res.status(500).json({ error: err.message });
  }
});

export default router;

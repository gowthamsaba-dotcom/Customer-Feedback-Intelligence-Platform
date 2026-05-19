import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();

// GET /api/supabase/products/:productName/dashboard-stats
router.get("/supabase/products/:productName/dashboard-stats", async (req, res): Promise<void> => {
  const { productName } = req.params;
  try {
    // All feedbacks with analysis joined
    const { data: rows, error } = await supabase
      .from("feedbacks")
      .select("feedback_id, created_date, feedback_analysis(sentiment, category, priority, feature_request)")
      .eq("product_name", productName);

    if (error) throw new Error(error.message);

    const items = (rows ?? []).map((r: any) => {
      const analysis = Array.isArray(r.feedback_analysis)
        ? r.feedback_analysis[0] ?? null
        : r.feedback_analysis ?? null;
      return {
        feedback_id: r.feedback_id,
        created_date: r.created_date as string,
        sentiment: analysis?.sentiment ?? null,
        category: analysis?.category ?? null,
        priority: analysis?.priority ?? null,
        feature_request: analysis?.feature_request ?? false,
      };
    });

    const total = items.length;
    const analysed = items.filter((i) => i.sentiment !== null);
    const positive = analysed.filter((i) => i.sentiment === "positive").length;
    const neutral = analysed.filter((i) => i.sentiment === "neutral").length;
    const negative = analysed.filter((i) => i.sentiment === "negative").length;
    const featureRequests = analysed.filter((i) => i.feature_request === true).length;

    // Category breakdown
    const catCounts: Record<string, number> = {};
    for (const item of analysed) {
      if (item.category) catCounts[item.category] = (catCounts[item.category] ?? 0) + 1;
    }
    const categories = Object.entries(catCounts)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    // Sentiment trend — group by created_date
    const dateSentiment: Record<string, { positive: number; neutral: number; negative: number }> = {};
    for (const item of analysed) {
      const d = item.created_date ?? "unknown";
      if (!dateSentiment[d]) dateSentiment[d] = { positive: 0, neutral: 0, negative: 0 };
      if (item.sentiment === "positive") dateSentiment[d].positive++;
      else if (item.sentiment === "neutral") dateSentiment[d].neutral++;
      else if (item.sentiment === "negative") dateSentiment[d].negative++;
    }
    const trend = Object.entries(dateSentiment)
      .map(([date, counts]) => ({ date, ...counts }))
      .sort((a, b) => a.date.localeCompare(b.date));

    res.json({
      total,
      analysed: analysed.length,
      positive,
      neutral,
      negative,
      featureRequests,
      positivePercent: analysed.length > 0 ? Math.round((positive / analysed.length) * 100) : 0,
      negativePercent: analysed.length > 0 ? Math.round((negative / analysed.length) * 100) : 0,
      categories,
      trend,
    });
  } catch (err: any) {
    req.log.error({ err }, "Failed to get dashboard stats");
    res.status(500).json({ error: err.message });
  }
});

// GET /api/supabase/products/:productName/feedbacks-analyzed
// Query params: sentiment, category, search, limit, offset
router.get("/supabase/products/:productName/feedbacks-analyzed", async (req, res): Promise<void> => {
  const { productName } = req.params;
  const { sentiment, category, search } = req.query as Record<string, string>;
  const limit = Math.min(Number(req.query.limit) || 50, 200);
  const offset = Number(req.query.offset) || 0;

  try {
    // Fetch all with analysis so we can filter (Supabase join filtering is limited)
    let query = supabase
      .from("feedbacks")
      .select("feedback_id, feedback_text, feedback_source, created_date, rating, feedback_analysis(sentiment, category, subcategory, priority, feature_request, ai_summary, confidence_score)", { count: "exact" })
      .eq("product_name", productName);

    if (search) {
      query = query.ilike("feedback_text", `%${search}%`);
    }

    query = query.order("created_date", { ascending: false });

    const { data, error, count } = await query;
    if (error) throw new Error(error.message);

    let items = (data ?? []).map((r: any) => {
      const analysis = Array.isArray(r.feedback_analysis)
        ? r.feedback_analysis[0] ?? null
        : r.feedback_analysis ?? null;
      return {
        feedback_id: r.feedback_id,
        feedback_text: r.feedback_text,
        feedback_source: r.feedback_source,
        created_date: r.created_date,
        rating: r.rating,
        sentiment: analysis?.sentiment ?? null,
        category: analysis?.category ?? null,
        subcategory: analysis?.subcategory ?? null,
        priority: analysis?.priority ?? null,
        feature_request: analysis?.feature_request ?? null,
        ai_summary: analysis?.ai_summary ?? null,
        confidence_score: analysis?.confidence_score ?? null,
      };
    });

    // Client-side filter on analysis fields (Supabase can't filter on joined table easily)
    if (sentiment) items = items.filter((i) => i.sentiment === sentiment);
    if (category) items = items.filter((i) => i.category === category);

    const total = items.length;
    const paged = items.slice(offset, offset + limit);

    res.json({ items: paged, total });
  } catch (err: any) {
    req.log.error({ err }, "Failed to get analyzed feedbacks");
    res.status(500).json({ error: err.message });
  }
});

// POST /api/supabase/products/:productName/ai-insights
router.post("/supabase/products/:productName/ai-insights", async (req, res): Promise<void> => {
  const { productName } = req.params;
  try {
    // Fetch sample of recent analysed feedback
    const { data, error } = await supabase
      .from("feedbacks")
      .select("feedback_text, feedback_analysis(sentiment, category, subcategory, priority, feature_request, ai_summary)")
      .eq("product_name", productName)
      .order("created_date", { ascending: false })
      .limit(60);

    if (error) throw new Error(error.message);

    const rows = (data ?? []).map((r: any) => {
      const a = Array.isArray(r.feedback_analysis) ? r.feedback_analysis[0] : r.feedback_analysis;
      return {
        text: r.feedback_text,
        sentiment: a?.sentiment,
        category: a?.category,
        subcategory: a?.subcategory,
        priority: a?.priority,
        feature_request: a?.feature_request,
        summary: a?.ai_summary,
      };
    }).filter((r) => r.sentiment); // only analysed

    if (rows.length === 0) {
      res.json({
        overallSentiment: { rating: "N/A", headline: "No analyzed feedback yet", description: "Upload and analyze feedback to see AI insights." },
        recurringComplaints: [],
        featureRequests: [],
        criticalRisks: [],
        positiveHighlights: [],
        actionItems: [],
      });
      return;
    }

    const positive = rows.filter((r) => r.sentiment === "positive").length;
    const negative = rows.filter((r) => r.sentiment === "negative").length;
    const neutral = rows.filter((r) => r.sentiment === "neutral").length;
    const total = rows.length;

    const feedbackDigest = rows
      .slice(0, 50)
      .map((r, i) => `[${i + 1}] Sentiment: ${r.sentiment} | Category: ${r.category}${r.subcategory ? "/" + r.subcategory : ""} | Priority: ${r.priority} | Feature request: ${r.feature_request}\nSummary: ${r.summary ?? r.text?.slice(0, 150)}`)
      .join("\n\n");

    const response = await openai.chat.completions.create({
      model: "gpt-5-mini",
      messages: [
        {
          role: "system",
          content: `You are a senior product intelligence analyst writing for a Product Manager audience. Analyze the customer feedback digest for "${productName}" and return a JSON object with exactly these six fields. Be concise, specific, and actionable — no filler text.

{
  "overallSentiment": {
    "rating": one of "Very Positive" | "Positive" | "Mixed" | "Negative" | "Very Negative",
    "headline": a 6-10 word headline capturing the dominant theme (e.g. "Strong UX praise overshadowed by checkout failures"),
    "description": 1-2 sentences max summarizing the sentiment landscape
  },
  "recurringComplaints": array of up to 5 {
    "title": short complaint title (5 words max),
    "description": one clear sentence describing the complaint,
    "count": estimated number of mentions,
    "priority": "low" | "medium" | "high" | "critical"
  },
  "featureRequests": array of up to 5 {
    "title": short feature name (5 words max),
    "description": one sentence describing what users want,
    "count": estimated number of requests
  },
  "criticalRisks": array of up to 4 {
    "title": short risk title (5 words max),
    "description": one sentence on why this is a business risk,
    "severity": "medium" | "high" | "critical"
  },
  "positiveHighlights": array of up to 4 {
    "title": short highlight title (5 words max),
    "description": one sentence on what customers love,
    "count": estimated mentions
  },
  "actionItems": array of up to 5 {
    "action": a clear, specific action for the PM team (start with a verb),
    "rationale": one sentence why this matters,
    "urgency": "immediate" | "this-sprint" | "next-quarter"
  }
}

Respond ONLY with valid JSON. No markdown, no code fences, no explanation.`,
        },
        {
          role: "user",
          content: `Product: ${productName}\nTotal analyzed: ${total} (${positive} positive, ${negative} negative, ${neutral} neutral)\n\nFeedback digest (showing ${Math.min(rows.length, 50)} of ${rows.length}):\n\n${feedbackDigest}`,
        },
      ],
      response_format: { type: "json_object" },
    });

    const finishReason = response.choices[0]?.finish_reason;
    const raw = response.choices[0]?.message?.content;

    req.log.info({ finishReason, rawLength: raw?.length }, "AI insights raw response");

    if (!raw || !raw.trim()) {
      throw new Error(`OpenAI returned empty content (finish_reason: ${finishReason})`);
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(raw);
    } catch {
      req.log.error({ raw }, "Failed to parse OpenAI JSON response");
      throw new Error(`OpenAI response was not valid JSON (finish_reason: ${finishReason})`);
    }

    res.json({
      overallSentiment: parsed.overallSentiment ?? { rating: "Mixed", headline: "", description: "" },
      recurringComplaints: Array.isArray(parsed.recurringComplaints) ? parsed.recurringComplaints.slice(0, 5) : [],
      featureRequests: Array.isArray(parsed.featureRequests) ? parsed.featureRequests.slice(0, 5) : [],
      criticalRisks: Array.isArray(parsed.criticalRisks) ? parsed.criticalRisks.slice(0, 4) : [],
      positiveHighlights: Array.isArray(parsed.positiveHighlights) ? parsed.positiveHighlights.slice(0, 4) : [],
      actionItems: Array.isArray(parsed.actionItems) ? parsed.actionItems.slice(0, 5) : [],
    });
  } catch (err: any) {
    req.log.error({ err }, "Failed to generate AI insights");
    res.status(500).json({ error: err.message });
  }
});

export default router;

import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_ANON_KEY environment variables");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export async function testConnection(): Promise<boolean> {
  const { error } = await supabase.from("feedbacks").select("id").limit(1);
  if (error && error.code !== "PGRST116") {
    throw new Error(`Supabase connection test failed: ${error.message}`);
  }
  return true;
}

export type Feedback = {
  id: string;
  feedback_id: string;
  product_name: string;
  feedback_text: string;
  feedback_source: string;
  created_date: string;
  rating?: number | null;
  created_at: string;
};

export type FeedbackAnalysis = {
  id: string;
  feedback_id: string;
  sentiment?: string | null;
  category?: string | null;
  subcategory?: string | null;
  priority?: string | null;
  feature_request?: boolean | null;
  ai_summary?: string | null;
  confidence_score?: number | null;
  processed_at: string;
};

export type InsertFeedback = Omit<Feedback, "id" | "created_at">;
export type InsertFeedbackAnalysis = Omit<FeedbackAnalysis, "id" | "processed_at">;

export async function insertFeedback(data: InsertFeedback): Promise<Feedback> {
  const { data: row, error } = await supabase
    .from("feedbacks")
    .insert(data)
    .select()
    .single();
  if (error) throw new Error(`Failed to insert feedback: ${error.message}`);
  return row as Feedback;
}

export async function insertFeedbackBatch(items: InsertFeedback[]): Promise<Feedback[]> {
  const { data: rows, error } = await supabase
    .from("feedbacks")
    .insert(items)
    .select();
  if (error) throw new Error(`Failed to batch insert feedbacks: ${error.message}`);
  return rows as Feedback[];
}

export async function insertFeedbackAnalysis(data: InsertFeedbackAnalysis): Promise<FeedbackAnalysis> {
  const { data: row, error } = await supabase
    .from("feedback_analysis")
    .insert(data)
    .select()
    .single();
  if (error) throw new Error(`Failed to insert feedback analysis: ${error.message}`);
  return row as FeedbackAnalysis;
}

export async function getFeedbackById(feedbackId: string): Promise<Feedback | null> {
  const { data, error } = await supabase
    .from("feedbacks")
    .select()
    .eq("feedback_id", feedbackId)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw new Error(`Failed to fetch feedback: ${error.message}`);
  }
  return data as Feedback;
}

export async function getFeedbacksByProduct(
  productName: string,
  limit = 50,
  offset = 0
): Promise<{ items: Feedback[]; total: number }> {
  const { data, error, count } = await supabase
    .from("feedbacks")
    .select("*", { count: "exact" })
    .eq("product_name", productName)
    .order("created_date", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(`Failed to fetch feedbacks: ${error.message}`);
  return { items: (data ?? []) as Feedback[], total: count ?? 0 };
}

export async function getAnalysisForFeedback(feedbackId: string): Promise<FeedbackAnalysis | null> {
  const { data, error } = await supabase
    .from("feedback_analysis")
    .select()
    .eq("feedback_id", feedbackId)
    .single();
  if (error) {
    if (error.code === "PGRST116") return null;
    throw new Error(`Failed to fetch analysis: ${error.message}`);
  }
  return data as FeedbackAnalysis;
}

export async function getFeedbackWithAnalysis(
  productName: string,
  limit = 50,
  offset = 0
): Promise<{ items: (Feedback & { analysis: FeedbackAnalysis | null })[]; total: number }> {
  const { data, error, count } = await supabase
    .from("feedbacks")
    .select("*, feedback_analysis(*)", { count: "exact" })
    .eq("product_name", productName)
    .order("created_date", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(`Failed to fetch feedbacks with analysis: ${error.message}`);

  const items = (data ?? []).map((row: any) => {
    const { feedback_analysis, ...feedback } = row;
    return {
      ...feedback,
      analysis: Array.isArray(feedback_analysis) ? (feedback_analysis[0] ?? null) : feedback_analysis ?? null,
    };
  });

  return { items, total: count ?? 0 };
}

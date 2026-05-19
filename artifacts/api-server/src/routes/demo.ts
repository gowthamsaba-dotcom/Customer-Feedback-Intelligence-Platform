import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, productsTable } from "@workspace/db";
import { supabase } from "../lib/supabase";

const router: IRouter = Router();

const DEMO_PRODUCT_NAME = "TravelMate Pro";
const DEMO_SUPABASE_NAME = "__demo__";

const DEMO_FEEDBACKS: Array<{
  feedback_id: string;
  product_name: string;
  feedback_text: string;
  feedback_source: string;
  created_date: string;
  rating: number;
}> = [
  { feedback_id: "demo-001", product_name: DEMO_SUPABASE_NAME, feedback_text: "The payment screen crashed right after I entered my card details. I was charged but got no confirmation. Had to call support to sort it out.", feedback_source: "app_store", created_date: "2026-04-28", rating: 1 },
  { feedback_id: "demo-002", product_name: DEMO_SUPABASE_NAME, feedback_text: "Love the Hidden Gems section. Found an incredible rooftop restaurant in Lisbon that I'd never have discovered otherwise.", feedback_source: "google_play", created_date: "2026-04-29", rating: 5 },
  { feedback_id: "demo-003", product_name: DEMO_SUPABASE_NAME, feedback_text: "Support took 4 days to respond to my lost booking. I was already at the hotel by the time they replied. Unacceptable for a travel app.", feedback_source: "trustpilot", created_date: "2026-04-30", rating: 2 },
  { feedback_id: "demo-004", product_name: DEMO_SUPABASE_NAME, feedback_text: "The search filters reset every time I hit back on a hotel listing. It's so frustrating when I've set 6 different filters.", feedback_source: "app_store", created_date: "2026-05-01", rating: 2 },
  { feedback_id: "demo-005", product_name: DEMO_SUPABASE_NAME, feedback_text: "Absolutely need offline itinerary access. I'm traveling internationally and can't always access data. My boarding pass almost expired while I was searching for it.", feedback_source: "google_play", created_date: "2026-05-01", rating: 3 },
  { feedback_id: "demo-006", product_name: DEMO_SUPABASE_NAME, feedback_text: "Best flight comparison tool I've used. Side by side view with layover times and baggage fees shown clearly. Competitors should copy this.", feedback_source: "app_store", created_date: "2026-05-02", rating: 5 },
  { feedback_id: "demo-007", product_name: DEMO_SUPABASE_NAME, feedback_text: "The app shows £340 for a hotel but at checkout it's suddenly £389. That bait-and-switch is a dealbreaker for me.", feedback_source: "trustpilot", created_date: "2026-05-02", rating: 1 },
  { feedback_id: "demo-008", product_name: DEMO_SUPABASE_NAME, feedback_text: "Would love a multi-city trip planner. Planning Rome → Florence → Venice requires three separate bookings. Super clunky.", feedback_source: "google_play", created_date: "2026-05-03", rating: 3 },
  { feedback_id: "demo-009", product_name: DEMO_SUPABASE_NAME, feedback_text: "App crashes every single time I open the itinerary tab. Running Android 13. Completely unusable right now.", feedback_source: "google_play", created_date: "2026-05-03", rating: 1 },
  { feedback_id: "demo-010", product_name: DEMO_SUPABASE_NAME, feedback_text: "Hotel prices here are genuinely cheaper than Booking.com and Expedia. Found my Paris hotel £60 cheaper. Checking here first every time now.", feedback_source: "trustpilot", created_date: "2026-05-04", rating: 5 },
  { feedback_id: "demo-011", product_name: DEMO_SUPABASE_NAME, feedback_text: "Please add price drop alerts for flights I've viewed. I checked a flight and it dropped $120 two days later. I only found out when I came back to book.", feedback_source: "app_store", created_date: "2026-05-04", rating: 4 },
  { feedback_id: "demo-012", product_name: DEMO_SUPABASE_NAME, feedback_text: "Got a duplicate charge on my credit card after a payment error. Still waiting for refund after 12 days.", feedback_source: "trustpilot", created_date: "2026-05-05", rating: 1 },
  { feedback_id: "demo-013", product_name: DEMO_SUPABASE_NAME, feedback_text: "The recommendation engine is surprisingly good. It suggested a boutique hotel near the Alhambra that was perfect for our anniversary trip.", feedback_source: "app_store", created_date: "2026-05-05", rating: 5 },
  { feedback_id: "demo-014", product_name: DEMO_SUPABASE_NAME, feedback_text: "Need a budget tracker. It's impossible to track total spend across flights, hotels, and experiences in one place.", feedback_source: "google_play", created_date: "2026-05-06", rating: 3 },
  { feedback_id: "demo-015", product_name: DEMO_SUPABASE_NAME, feedback_text: "Payment failed three times in a row. Each attempt seemed to charge my card. Very stressed until the charges reversed.", feedback_source: "app_store", created_date: "2026-05-06", rating: 1 },
  { feedback_id: "demo-016", product_name: DEMO_SUPABASE_NAME, feedback_text: "Group booking is a nightmare. Had to book 4 separate tickets for the same flight and couldn't seat us together.", feedback_source: "trustpilot", created_date: "2026-05-07", rating: 2 },
  { feedback_id: "demo-017", product_name: DEMO_SUPABASE_NAME, feedback_text: "Search is fast and clean. Destination autocomplete works really well. Feels polished compared to older apps.", feedback_source: "app_store", created_date: "2026-05-07", rating: 5 },
  { feedback_id: "demo-018", product_name: DEMO_SUPABASE_NAME, feedback_text: "Itinerary crashes again on my Galaxy S23. Please fix this — I rely on this for work travel.", feedback_source: "google_play", created_date: "2026-05-08", rating: 1 },
  { feedback_id: "demo-019", product_name: DEMO_SUPABASE_NAME, feedback_text: "Support is way too slow. Submitted a ticket about a wrong hotel check-in date 5 days ago. Still nothing.", feedback_source: "trustpilot", created_date: "2026-05-08", rating: 2 },
  { feedback_id: "demo-020", product_name: DEMO_SUPABASE_NAME, feedback_text: "I want to invite my wife to view and approve the holiday itinerary from her own account. Some sort of shared trip view would be amazing.", feedback_source: "app_store", created_date: "2026-05-09", rating: 4 },
  { feedback_id: "demo-021", product_name: DEMO_SUPABASE_NAME, feedback_text: "The local experiences catalog is incredible. Booked a private wine tour in Tuscany that wasn't on any other platform.", feedback_source: "google_play", created_date: "2026-05-09", rating: 5 },
  { feedback_id: "demo-022", product_name: DEMO_SUPABASE_NAME, feedback_text: "Filters reset issue has been there for months. Please fix it — it's one of the most basic UX things and it's broken.", feedback_source: "trustpilot", created_date: "2026-05-10", rating: 2 },
  { feedback_id: "demo-023", product_name: DEMO_SUPABASE_NAME, feedback_text: "Offline access for confirmed bookings is a must. Downloaded the app specifically thinking it worked offline.", feedback_source: "app_store", created_date: "2026-05-10", rating: 3 },
  { feedback_id: "demo-024", product_name: DEMO_SUPABASE_NAME, feedback_text: "Really solid app overall. Minor bugs but nothing dealbreaking. The flight search alone saves me a ton of time.", feedback_source: "google_play", created_date: "2026-05-11", rating: 4 },
  { feedback_id: "demo-025", product_name: DEMO_SUPABASE_NAME, feedback_text: "Checked out at $210, card charged $267. The price shown during booking was definitely different. Need a receipt breakdown.", feedback_source: "trustpilot", created_date: "2026-05-11", rating: 1 },
  { feedback_id: "demo-026", product_name: DEMO_SUPABASE_NAME, feedback_text: "Would really appreciate a price alert feature. I follow certain routes and want to know when prices drop.", feedback_source: "app_store", created_date: "2026-05-12", rating: 4 },
  { feedback_id: "demo-027", product_name: DEMO_SUPABASE_NAME, feedback_text: "Support team eventually resolved my issue but it took 6 days. For travel problems that need quick resolution this is far too slow.", feedback_source: "google_play", created_date: "2026-05-12", rating: 2 },
  { feedback_id: "demo-028", product_name: DEMO_SUPABASE_NAME, feedback_text: "The app UI is genuinely beautiful and easy to navigate. My elderly parents could use it with no help.", feedback_source: "app_store", created_date: "2026-05-13", rating: 5 },
  { feedback_id: "demo-029", product_name: DEMO_SUPABASE_NAME, feedback_text: "Budget tracker is my most wanted feature. We overspent our last holiday by £400 because we had no way to track total costs.", feedback_source: "trustpilot", created_date: "2026-05-13", rating: 3 },
  { feedback_id: "demo-030", product_name: DEMO_SUPABASE_NAME, feedback_text: "Multi-destination planning is the only thing keeping me on competitors. TravelMate is better in every other way.", feedback_source: "google_play", created_date: "2026-05-14", rating: 4 },
];

const DEMO_ANALYSIS: Array<{
  feedback_id: string;
  sentiment: string;
  category: string;
  subcategory: string;
  priority: string;
  feature_request: boolean;
  ai_summary: string;
  confidence_score: number;
}> = [
  { feedback_id: "demo-001", sentiment: "negative", category: "Bug Report", subcategory: "Payment", priority: "critical", feature_request: false, ai_summary: "Payment screen crashed after card entry, user charged with no confirmation.", confidence_score: 0.97 },
  { feedback_id: "demo-002", sentiment: "positive", category: "UX", subcategory: "Discovery", priority: "low", feature_request: false, ai_summary: "User praises Hidden Gems section for surfacing unique local restaurants.", confidence_score: 0.95 },
  { feedback_id: "demo-003", sentiment: "negative", category: "Support", subcategory: "Response Time", priority: "high", feature_request: false, ai_summary: "Support took 4 days to respond to lost booking during active trip.", confidence_score: 0.96 },
  { feedback_id: "demo-004", sentiment: "negative", category: "Bug Report", subcategory: "Filters", priority: "high", feature_request: false, ai_summary: "Search filters reset on every back navigation, forcing repeated filter setup.", confidence_score: 0.94 },
  { feedback_id: "demo-005", sentiment: "neutral", category: "Feature Request", subcategory: "Offline Access", priority: "medium", feature_request: true, ai_summary: "User requests offline itinerary access for international travel without data.", confidence_score: 0.93 },
  { feedback_id: "demo-006", sentiment: "positive", category: "UX", subcategory: "Flight Comparison", priority: "low", feature_request: false, ai_summary: "User highly praises side-by-side flight comparison as a standout differentiator.", confidence_score: 0.97 },
  { feedback_id: "demo-007", sentiment: "negative", category: "Pricing", subcategory: "Price Discrepancy", priority: "critical", feature_request: false, ai_summary: "Price shown on listing was £49 less than checkout price, user calls it bait-and-switch.", confidence_score: 0.98 },
  { feedback_id: "demo-008", sentiment: "neutral", category: "Feature Request", subcategory: "Multi-City Planning", priority: "medium", feature_request: true, ai_summary: "User requests integrated multi-city trip planner to avoid multiple separate bookings.", confidence_score: 0.92 },
  { feedback_id: "demo-009", sentiment: "negative", category: "Bug Report", subcategory: "Crash", priority: "critical", feature_request: false, ai_summary: "App crashes every time itinerary tab is opened on Android 13.", confidence_score: 0.99 },
  { feedback_id: "demo-010", sentiment: "positive", category: "Pricing", subcategory: "Value", priority: "low", feature_request: false, ai_summary: "User found hotel £60 cheaper than competitors and now checks TravelMate first.", confidence_score: 0.95 },
  { feedback_id: "demo-011", sentiment: "positive", category: "Feature Request", subcategory: "Price Alerts", priority: "medium", feature_request: true, ai_summary: "User requests price drop alerts for previously viewed flights.", confidence_score: 0.91 },
  { feedback_id: "demo-012", sentiment: "negative", category: "Bug Report", subcategory: "Payment", priority: "critical", feature_request: false, ai_summary: "Duplicate card charge after payment error, refund pending 12 days.", confidence_score: 0.98 },
  { feedback_id: "demo-013", sentiment: "positive", category: "UX", subcategory: "Recommendations", priority: "low", feature_request: false, ai_summary: "Recommendation engine suggested a boutique hotel perfectly matched to occasion.", confidence_score: 0.94 },
  { feedback_id: "demo-014", sentiment: "neutral", category: "Feature Request", subcategory: "Budget Tracker", priority: "medium", feature_request: true, ai_summary: "User requests integrated budget tracker to aggregate spend across all bookings.", confidence_score: 0.92 },
  { feedback_id: "demo-015", sentiment: "negative", category: "Bug Report", subcategory: "Payment", priority: "critical", feature_request: false, ai_summary: "Payment failed 3 times with apparent charges each attempt, causing user stress.", confidence_score: 0.97 },
  { feedback_id: "demo-016", sentiment: "negative", category: "Feature Request", subcategory: "Group Booking", priority: "high", feature_request: true, ai_summary: "Group booking requires separate reservations with no seat-together coordination.", confidence_score: 0.90 },
  { feedback_id: "demo-017", sentiment: "positive", category: "UX", subcategory: "Search", priority: "low", feature_request: false, ai_summary: "User praises fast, clean search with accurate destination autocomplete.", confidence_score: 0.95 },
  { feedback_id: "demo-018", sentiment: "negative", category: "Bug Report", subcategory: "Crash", priority: "critical", feature_request: false, ai_summary: "Itinerary tab crashes on Galaxy S23 (Android 13), preventing work travel use.", confidence_score: 0.98 },
  { feedback_id: "demo-019", sentiment: "negative", category: "Support", subcategory: "Response Time", priority: "high", feature_request: false, ai_summary: "5-day support delay for wrong check-in date with no resolution yet.", confidence_score: 0.96 },
  { feedback_id: "demo-020", sentiment: "positive", category: "Feature Request", subcategory: "Group Booking", priority: "medium", feature_request: true, ai_summary: "User requests shared trip view for partners to jointly review and approve bookings.", confidence_score: 0.91 },
  { feedback_id: "demo-021", sentiment: "positive", category: "UX", subcategory: "Experiences", priority: "low", feature_request: false, ai_summary: "User booked exclusive private wine tour unavailable on other platforms via experiences catalog.", confidence_score: 0.95 },
  { feedback_id: "demo-022", sentiment: "negative", category: "Bug Report", subcategory: "Filters", priority: "high", feature_request: false, ai_summary: "Persistent filter reset bug unresolved for months, described as basic UX failure.", confidence_score: 0.94 },
  { feedback_id: "demo-023", sentiment: "neutral", category: "Feature Request", subcategory: "Offline Access", priority: "medium", feature_request: true, ai_summary: "User downloaded app expecting offline access, disappointed it is not available.", confidence_score: 0.93 },
  { feedback_id: "demo-024", sentiment: "positive", category: "UX", subcategory: "General", priority: "low", feature_request: false, ai_summary: "User rates app highly overall with minor bugs, finds flight search highly efficient.", confidence_score: 0.90 },
  { feedback_id: "demo-025", sentiment: "negative", category: "Pricing", subcategory: "Price Discrepancy", priority: "critical", feature_request: false, ai_summary: "Final charge $57 higher than booking price shown, user requests itemized receipt.", confidence_score: 0.97 },
  { feedback_id: "demo-026", sentiment: "positive", category: "Feature Request", subcategory: "Price Alerts", priority: "medium", feature_request: true, ai_summary: "User wants price drop alerts for tracked flight routes.", confidence_score: 0.91 },
  { feedback_id: "demo-027", sentiment: "negative", category: "Support", subcategory: "Response Time", priority: "high", feature_request: false, ai_summary: "6-day support resolution deemed unacceptable for time-sensitive travel issues.", confidence_score: 0.95 },
  { feedback_id: "demo-028", sentiment: "positive", category: "UX", subcategory: "Accessibility", priority: "low", feature_request: false, ai_summary: "User praises beautiful, intuitive UI accessible enough for elderly parents.", confidence_score: 0.94 },
  { feedback_id: "demo-029", sentiment: "neutral", category: "Feature Request", subcategory: "Budget Tracker", priority: "medium", feature_request: true, ai_summary: "User overspent by £400 on last holiday due to lack of integrated spend tracking.", confidence_score: 0.93 },
  { feedback_id: "demo-030", sentiment: "positive", category: "Feature Request", subcategory: "Multi-City Planning", priority: "medium", feature_request: true, ai_summary: "Multi-city planning is the only reason user stays on competing platforms.", confidence_score: 0.92 },
];

// POST /api/demo/setup — idempotent, seeds demo product + Supabase feedback
router.post("/demo/setup", async (req, res): Promise<void> => {
  try {
    // 1. Find or create demo product in PostgreSQL
    const existing = await db.select().from(productsTable).where(eq(productsTable.name, DEMO_PRODUCT_NAME));
    let product = existing[0];

    if (!product) {
      const [created] = await db.insert(productsTable).values({
        name: DEMO_PRODUCT_NAME,
        description: "An AI-powered travel booking platform helping users discover, plan, and book flights, hotels, and experiences globally.",
        industry: "Travel & Hospitality",
        targetAudience: "Frequent travelers, digital nomads, and vacation planners aged 25–45",
        feedbackCount: DEMO_FEEDBACKS.length,
        uploadCount: 1,
      }).returning();
      product = created;
      req.log.info({ productId: product.id }, "Created demo product");
    }

    // 2. Check if Supabase already has demo feedback
    const { count, error: countError } = await supabase
      .from("feedbacks")
      .select("*", { count: "exact", head: true })
      .eq("product_name", DEMO_SUPABASE_NAME);

    if (countError) throw new Error(countError.message);

    if (!count || count === 0) {
      // 3. Insert demo feedbacks
      const { error: fbError } = await supabase
        .from("feedbacks")
        .insert(DEMO_FEEDBACKS);
      if (fbError) throw new Error(`Insert feedbacks: ${fbError.message}`);

      // 4. Insert demo analysis
      const { error: anError } = await supabase
        .from("feedback_analysis")
        .insert(DEMO_ANALYSIS);
      if (anError) throw new Error(`Insert analysis: ${anError.message}`);

      req.log.info({ count: DEMO_FEEDBACKS.length }, "Seeded demo feedback");

      // 5. Update feedbackCount on the product
      await db.update(productsTable)
        .set({ feedbackCount: DEMO_FEEDBACKS.length, uploadCount: 1 })
        .where(eq(productsTable.id, product.id));
    }

    res.json({ productId: product.id, productName: DEMO_PRODUCT_NAME });
  } catch (err: any) {
    req.log.error({ err }, "Demo setup failed");
    res.status(500).json({ error: err.message });
  }
});

export const DEMO_SUPABASE_PRODUCT_NAME = DEMO_SUPABASE_NAME;

export default router;

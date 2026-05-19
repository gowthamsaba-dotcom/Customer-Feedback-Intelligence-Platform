import { useState, useRef } from "react";
import { useParams, Link, useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useGetProduct, getGetProductQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import {
  MessageSquare, UploadCloud, TrendingUp, TrendingDown, Sparkles,
  Lightbulb, AlertTriangle, Search, ChevronDown, X, RefreshCw,
  Zap, BarChart3, ThumbsUp, ThumbsDown, Pencil, MousePointerClick,
  CheckCircle2, ShieldAlert, Star, ArrowRight, Clock, Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";

// ── colours ──────────────────────────────────────────────────────────────────
const S_COLORS = { positive: "#10b981", neutral: "#94a3b8", negative: "#f43f5e" };
const CAT_COLORS = ["#6366f1","#10b981","#f59e0b","#f43f5e","#8b5cf6","#06b6d4","#ec4899","#84cc16"];

const PRIORITY_CFG: Record<string, { cls: string; label: string }> = {
  critical: { cls: "text-red-700 bg-red-50 border-red-200", label: "Critical" },
  high:     { cls: "text-orange-700 bg-orange-50 border-orange-200", label: "High" },
  medium:   { cls: "text-amber-700 bg-amber-50 border-amber-200", label: "Medium" },
  low:      { cls: "text-emerald-700 bg-emerald-50 border-emerald-200", label: "Low" },
};

const SENTIMENT_CFG: Record<string, { cls: string; dot: string }> = {
  positive: { cls: "text-emerald-700 bg-emerald-50 border-emerald-200", dot: "bg-emerald-500" },
  neutral:  { cls: "text-slate-600 bg-slate-50 border-slate-200", dot: "bg-slate-400" },
  negative: { cls: "text-rose-700 bg-rose-50 border-rose-200", dot: "bg-rose-500" },
};

// ── fetch helpers ─────────────────────────────────────────────────────────────
async function fetchDashboardStats(productName: string) {
  const r = await fetch(`/api/supabase/products/${encodeURIComponent(productName)}/dashboard-stats`);
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<{
    total: number; analysed: number;
    positive: number; neutral: number; negative: number;
    featureRequests: number; positivePercent: number; negativePercent: number;
    categories: { category: string; count: number }[];
    trend: { date: string; positive: number; neutral: number; negative: number }[];
  }>;
}

async function fetchFeedbacksAnalyzed(
  productName: string,
  opts: { sentiment?: string; category?: string; search?: string; limit?: number; offset?: number }
) {
  const params = new URLSearchParams();
  if (opts.sentiment) params.set("sentiment", opts.sentiment);
  if (opts.category) params.set("category", opts.category);
  if (opts.search) params.set("search", opts.search);
  params.set("limit", String(opts.limit ?? 50));
  params.set("offset", String(opts.offset ?? 0));
  const r = await fetch(`/api/supabase/products/${encodeURIComponent(productName)}/feedbacks-analyzed?${params}`);
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<{
    items: {
      feedback_id: string; feedback_text: string; feedback_source: string;
      created_date: string; sentiment: string | null; category: string | null;
      subcategory: string | null; priority: string | null;
      feature_request: boolean | null; ai_summary: string | null;
    }[];
    total: number;
  }>;
}

async function postAiInsights(productName: string) {
  const r = await fetch(`/api/supabase/products/${encodeURIComponent(productName)}/ai-insights`, {
    method: "POST",
  });
  if (!r.ok) throw new Error(await r.text());
  return r.json() as Promise<{
    executiveSummary: string;
    recurringIssues: { title: string; description: string; count: number; priority: string }[];
    topFeatureRequests: { title: string; description: string; count: number }[];
  }>;
}

// ── small components ──────────────────────────────────────────────────────────
function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted", className)} />;
}

function KpiCard({
  label, value, sub, icon, trend, loading,
}: {
  label: string; value: string | number; sub?: string;
  icon: React.ReactNode; trend?: "up" | "down" | "neutral"; loading?: boolean;
}) {
  if (loading) return <Skeleton className="h-28" />;
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</span>
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center text-primary">{icon}</div>
      </div>
      <div className="text-3xl font-bold text-foreground tracking-tight">{value}</div>
      {sub && (
        <div className={cn(
          "flex items-center gap-1 text-xs mt-1.5 font-medium",
          trend === "up" ? "text-emerald-600" : trend === "down" ? "text-rose-600" : "text-muted-foreground"
        )}>
          {trend === "up" && <TrendingUp className="w-3 h-3" />}
          {trend === "down" && <TrendingDown className="w-3 h-3" />}
          {sub}
        </div>
      )}
    </Card>
  );
}

function SentimentBadge({ value }: { value: string | null }) {
  if (!value) return <span className="text-muted-foreground text-xs">—</span>;
  const cfg = SENTIMENT_CFG[value] ?? { cls: "text-muted-foreground bg-muted border-border", dot: "bg-muted-foreground" };
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-medium px-2 py-0.5 rounded-full border capitalize", cfg.cls)}>
      <span className={cn("w-1.5 h-1.5 rounded-full", cfg.dot)} />
      {value}
    </span>
  );
}

function PriorityBadge({ value }: { value: string | null }) {
  if (!value) return <span className="text-muted-foreground text-xs">—</span>;
  const cfg = PRIORITY_CFG[value] ?? { cls: "text-muted-foreground bg-muted border-border", label: value };
  return (
    <span className={cn("inline-flex items-center text-xs font-medium px-2 py-0.5 rounded-full border capitalize", cfg.cls)}>
      {cfg.label}
    </span>
  );
}

function InsightSection({
  icon, title, empty, emptyText, children,
}: {
  icon: React.ReactNode; title: string; empty: boolean; emptyText: string; children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-1.5 mb-3">
        {icon}
        <p className="text-xs font-semibold text-foreground uppercase tracking-wider">{title}</p>
      </div>
      {empty ? (
        <p className="text-xs text-muted-foreground italic">{emptyText}</p>
      ) : (
        <div className="space-y-2">{children}</div>
      )}
    </div>
  );
}

function InsightItem({
  title, description, right,
}: {
  title: string; description: string; right?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-2 py-2 border-t border-border/60 first:border-t-0 first:pt-0">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground leading-snug">{title}</p>
        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{description}</p>
      </div>
      {right && <div className="mt-0.5">{right}</div>}
    </div>
  );
}

// ── main dashboard ────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);
  const [, navigate] = useLocation();

  const [search, setSearch] = useState("");
  const [sentimentFilter, setSentimentFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const explorerRef = useRef<HTMLDivElement>(null);

  const { data: product } = useGetProduct(productId, {
    query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) },
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["supabase-dashboard-stats", product?.name],
    queryFn: () => fetchDashboardStats(product!.name),
    enabled: !!product?.name,
    staleTime: 30_000,
  });

  const { data: feedbackData, isLoading: feedbackLoading } = useQuery({
    queryKey: ["supabase-feedbacks-analyzed", product?.name, sentimentFilter, categoryFilter, search],
    queryFn: () => fetchFeedbacksAnalyzed(product!.name, {
      sentiment: sentimentFilter || undefined,
      category: categoryFilter || undefined,
      search: search || undefined,
    }),
    enabled: !!product?.name,
    staleTime: 30_000,
  });

  const insightsMutation = useMutation({
    mutationFn: () => postAiInsights(product!.name),
  });

  const sentimentPieData = stats
    ? [
        { name: "Positive", value: stats.positive, color: S_COLORS.positive },
        { name: "Neutral",  value: stats.neutral,  color: S_COLORS.neutral },
        { name: "Negative", value: stats.negative, color: S_COLORS.negative },
      ].filter((d) => d.value > 0)
    : [];

  const noData = !statsLoading && (!stats || stats.total === 0);

  function applySearch() {
    setSearch(searchInput);
  }

  function clearFilters() {
    setSearch("");
    setSearchInput("");
    setSentimentFilter("");
    setCategoryFilter("");
  }

  function scrollToExplorer() {
    setTimeout(() => explorerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }

  function handleSentimentClick(data: any) {
    const val = data?.name?.toLowerCase() ?? "";
    setSentimentFilter((prev) => (prev === val ? "" : val));
    scrollToExplorer();
  }

  function handleCategoryClick(data: any) {
    const val = data?.activePayload?.[0]?.payload?.category ?? data?.category ?? "";
    setCategoryFilter((prev) => (prev === val ? "" : val));
    scrollToExplorer();
  }

  const activeFilters = [sentimentFilter, categoryFilter, search].filter(Boolean).length;

  return (
    <Layout productId={productId}>
      <div className="p-8 space-y-6 max-w-7xl">

        {/* ── Header ── */}
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">
              {product?.name ?? "Dashboard"}
            </h1>
            {product?.description && (
              <p className="text-muted-foreground text-sm mt-1 max-w-lg">{product.description}</p>
            )}
            {product?.industry && (
              <Badge variant="secondary" className="mt-2 text-xs">{product.industry}</Badge>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate(`/products/${productId}/edit`)}>
              <Pencil className="w-4 h-4" /> Edit
            </Button>
            <Link href={`/products/${productId}/upload`}>
              <Button variant="outline" size="sm" className="gap-2">
                <UploadCloud className="w-4 h-4" /> Upload CSV
              </Button>
            </Link>
          </div>
        </div>

        {/* ── Empty state ── */}
        {noData && (
          <div className="flex flex-col items-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-accent flex items-center justify-center mb-5">
              <BarChart3 className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-2">No data yet</h2>
            <p className="text-muted-foreground text-sm max-w-xs mb-6">
              Upload and analyze customer feedback CSVs to see insights here.
            </p>
            <Link href={`/products/${productId}/upload`}>
              <Button className="gap-2"><UploadCloud className="w-4 h-4" /> Upload Feedback CSV</Button>
            </Link>
          </div>
        )}

        {!noData && (
          <>
            {/* ── KPI Cards ── */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard
                label="Total Feedback"
                value={statsLoading ? "—" : stats!.total.toLocaleString()}
                sub={stats ? `${stats.analysed} analyzed` : undefined}
                icon={<MessageSquare className="w-4 h-4" />}
                loading={statsLoading}
              />
              <KpiCard
                label="Positive Feedback"
                value={statsLoading ? "—" : `${stats!.positivePercent}%`}
                sub={stats ? `${stats.positive} responses` : undefined}
                icon={<ThumbsUp className="w-4 h-4" />}
                trend="up"
                loading={statsLoading}
              />
              <KpiCard
                label="Negative Feedback"
                value={statsLoading ? "—" : `${stats!.negativePercent}%`}
                sub={stats ? `${stats.negative} responses` : undefined}
                icon={<ThumbsDown className="w-4 h-4" />}
                trend={stats && stats.negativePercent > 30 ? "down" : "neutral"}
                loading={statsLoading}
              />
              <KpiCard
                label="Feature Requests"
                value={statsLoading ? "—" : stats!.featureRequests.toLocaleString()}
                sub="detected by AI"
                icon={<Zap className="w-4 h-4" />}
                loading={statsLoading}
              />
            </div>

            {/* ── Charts Row ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Sentiment Donut */}
              <Card className="p-5">
                <div className="flex items-start justify-between mb-1">
                  <h3 className="text-sm font-semibold text-foreground">Sentiment Distribution</h3>
                  {sentimentFilter && (
                    <button onClick={() => setSentimentFilter("")} className="flex items-center gap-1 text-xs text-primary hover:underline">
                      <X className="w-3 h-3" /> Clear
                    </button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-1">Overall sentiment breakdown</p>
                <p className="text-xs text-muted-foreground/60 mb-3 flex items-center gap-1">
                  <MousePointerClick className="w-3 h-3" /> Click a segment to filter
                </p>
                {statsLoading ? (
                  <Skeleton className="h-52" />
                ) : sentimentPieData.length === 0 ? (
                  <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">No data</div>
                ) : (
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sentimentPieData}
                          cx="50%" cy="50%"
                          innerRadius={58} outerRadius={82}
                          paddingAngle={3} dataKey="value"
                          onClick={handleSentimentClick}
                          style={{ cursor: "pointer" }}
                        >
                          {sentimentPieData.map((entry, i) => {
                            const isActive = !sentimentFilter || sentimentFilter === entry.name.toLowerCase();
                            return (
                              <Cell
                                key={i}
                                fill={entry.color}
                                strokeWidth={sentimentFilter === entry.name.toLowerCase() ? 3 : 0}
                                stroke={sentimentFilter === entry.name.toLowerCase() ? entry.color : undefined}
                                opacity={isActive ? 1 : 0.3}
                              />
                            );
                          })}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid hsl(220 15% 88%)", fontSize: 12 }} />
                        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>

              {/* Category Bar */}
              <Card className="p-5 lg:col-span-2">
                <div className="flex items-start justify-between mb-1">
                  <h3 className="text-sm font-semibold text-foreground">Top Categories</h3>
                  {categoryFilter && (
                    <button onClick={() => setCategoryFilter("")} className="flex items-center gap-1 text-xs text-primary hover:underline">
                      <X className="w-3 h-3" /> Clear
                    </button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground mb-1">Feedback volume by AI-classified category</p>
                <p className="text-xs text-muted-foreground/60 mb-3 flex items-center gap-1">
                  <MousePointerClick className="w-3 h-3" /> Click a bar to filter
                </p>
                {statsLoading ? (
                  <Skeleton className="h-52" />
                ) : !stats?.categories.length ? (
                  <div className="h-52 flex items-center justify-center text-sm text-muted-foreground">No data</div>
                ) : (
                  <div className="h-52">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={stats.categories}
                        margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
                        onClick={handleCategoryClick}
                        style={{ cursor: "pointer" }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 15% 92%)" vertical={false} />
                        <XAxis dataKey="category" tick={{ fontSize: 10, fill: "hsl(220 15% 50%)" }} />
                        <YAxis tick={{ fontSize: 11, fill: "hsl(220 15% 50%)" }} />
                        <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid hsl(220 15% 88%)", fontSize: 12 }} />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {stats.categories.map((cat, i) => {
                            const isActive = !categoryFilter || categoryFilter === cat.category;
                            return (
                              <Cell
                                key={i}
                                fill={CAT_COLORS[i % CAT_COLORS.length]}
                                opacity={isActive ? 1 : 0.3}
                              />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </Card>
            </div>

            {/* Trend Line */}
            {(!statsLoading && stats && stats.trend.length > 1) && (
              <Card className="p-5">
                <h3 className="text-sm font-semibold text-foreground mb-1">Feedback Trend</h3>
                <p className="text-xs text-muted-foreground mb-4">Sentiment volume over time</p>
                <div className="h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={stats.trend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 15% 92%)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: "hsl(220 15% 50%)" }} />
                      <YAxis tick={{ fontSize: 11, fill: "hsl(220 15% 50%)" }} />
                      <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid hsl(220 15% 88%)", fontSize: 12 }} />
                      <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                      <Line type="monotone" dataKey="positive" stroke={S_COLORS.positive} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="neutral"  stroke={S_COLORS.neutral}  strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="negative" stroke={S_COLORS.negative} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            {/* ── AI Insights ── */}
            <Card className="p-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-violet-100 flex items-center justify-center">
                    <Sparkles className="w-4 h-4 text-violet-600" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">AI Insights</h3>
                    <p className="text-xs text-muted-foreground">Generated from your analyzed feedback</p>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => insightsMutation.mutate()}
                  disabled={insightsMutation.isPending}
                >
                  {insightsMutation.isPending ? (
                    <><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Generating…</>
                  ) : (
                    <><Sparkles className="w-3.5 h-3.5" /> {insightsMutation.data ? "Regenerate" : "Generate Insights"}</>
                  )}
                </Button>
              </div>

              {!insightsMutation.data && !insightsMutation.isPending && (
                <div className="rounded-xl border-2 border-dashed border-border p-10 text-center">
                  <Sparkles className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm font-medium text-foreground mb-1">No summary generated yet</p>
                  <p className="text-xs text-muted-foreground max-w-sm mx-auto">Click "Generate Insights" to get a structured AI executive summary across 5 sections plus immediate action items.</p>
                </div>
              )}

              {insightsMutation.isPending && (
                <div className="space-y-3 animate-pulse">
                  <Skeleton className="h-20" />
                  <div className="grid grid-cols-2 gap-3">
                    {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-36" />)}
                  </div>
                  <Skeleton className="h-32" />
                </div>
              )}

              {insightsMutation.isError && (
                <div className="flex items-center gap-2 p-4 rounded-lg bg-destructive/5 border border-destructive/20 text-sm text-destructive">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  Failed to generate insights. Please try again.
                </div>
              )}

              {insightsMutation.data && (() => {
                const d = insightsMutation.data as any;
                const RATING_CFG: Record<string, { bg: string; text: string; border: string; dot: string }> = {
                  "Very Positive": { bg: "bg-emerald-50", text: "text-emerald-800", border: "border-emerald-200", dot: "bg-emerald-500" },
                  "Positive":      { bg: "bg-green-50",   text: "text-green-800",   border: "border-green-200",   dot: "bg-green-500" },
                  "Mixed":         { bg: "bg-amber-50",   text: "text-amber-800",   border: "border-amber-200",   dot: "bg-amber-500" },
                  "Negative":      { bg: "bg-rose-50",    text: "text-rose-800",    border: "border-rose-200",    dot: "bg-rose-500" },
                  "Very Negative": { bg: "bg-red-50",     text: "text-red-800",     border: "border-red-200",     dot: "bg-red-500" },
                };
                const URGENCY_CFG: Record<string, { cls: string; label: string; icon: React.ReactNode }> = {
                  "immediate":    { cls: "text-red-700 bg-red-50 border-red-200",    label: "Immediate",    icon: <Flame className="w-3 h-3" /> },
                  "this-sprint":  { cls: "text-amber-700 bg-amber-50 border-amber-200", label: "This Sprint", icon: <Clock className="w-3 h-3" /> },
                  "next-quarter": { cls: "text-blue-700 bg-blue-50 border-blue-200",  label: "Next Quarter", icon: <ArrowRight className="w-3 h-3" /> },
                };
                const SEV_CFG: Record<string, { cls: string }> = {
                  critical: { cls: "text-red-700 bg-red-50 border-red-200" },
                  high:     { cls: "text-orange-700 bg-orange-50 border-orange-200" },
                  medium:   { cls: "text-amber-700 bg-amber-50 border-amber-200" },
                };
                const rating = d.overallSentiment?.rating ?? "Mixed";
                const rc = RATING_CFG[rating] ?? RATING_CFG["Mixed"];

                return (
                  <div className="space-y-5">

                    {/* ① Overall Sentiment Banner */}
                    <div className={cn("rounded-xl border p-4 flex items-start gap-4", rc.bg, rc.border)}>
                      <div className={cn("w-2.5 h-2.5 rounded-full mt-1 flex-shrink-0", rc.dot)} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className={cn("text-xs font-bold uppercase tracking-wider", rc.text)}>Overall Customer Sentiment</span>
                          <span className={cn("text-xs font-semibold px-2 py-0.5 rounded-full border", rc.bg, rc.text, rc.border)}>{rating}</span>
                        </div>
                        <p className={cn("text-sm font-semibold mb-0.5", rc.text)}>{d.overallSentiment?.headline}</p>
                        <p className={cn("text-xs leading-relaxed", rc.text, "opacity-80")}>{d.overallSentiment?.description}</p>
                      </div>
                    </div>

                    {/* ②③④⑤ Four section grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                      {/* Top Recurring Complaints */}
                      <InsightSection
                        icon={<AlertTriangle className="w-3.5 h-3.5 text-orange-500" />}
                        title="Top Recurring Complaints"
                        empty={!d.recurringComplaints?.length}
                        emptyText="No recurring complaints detected."
                      >
                        {d.recurringComplaints?.map((item: any, i: number) => (
                          <InsightItem key={i} title={item.title} description={item.description} right={
                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <PriorityBadge value={item.priority} />
                              <span className="text-xs text-muted-foreground whitespace-nowrap">×{item.count}</span>
                            </div>
                          } />
                        ))}
                      </InsightSection>

                      {/* Most Requested Features */}
                      <InsightSection
                        icon={<Lightbulb className="w-3.5 h-3.5 text-blue-500" />}
                        title="Most Requested Features"
                        empty={!d.featureRequests?.length}
                        emptyText="No feature requests detected."
                      >
                        {d.featureRequests?.map((item: any, i: number) => (
                          <InsightItem key={i} title={item.title} description={item.description} right={
                            <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">×{item.count}</span>
                          } />
                        ))}
                      </InsightSection>

                      {/* Critical Product Risks */}
                      <InsightSection
                        icon={<ShieldAlert className="w-3.5 h-3.5 text-red-500" />}
                        title="Critical Product Risks"
                        empty={!d.criticalRisks?.length}
                        emptyText="No critical risks identified."
                      >
                        {d.criticalRisks?.map((item: any, i: number) => (
                          <InsightItem key={i} title={item.title} description={item.description} right={
                            <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full border capitalize flex-shrink-0", SEV_CFG[item.severity]?.cls ?? "text-muted-foreground bg-muted border-border")}>
                              {item.severity}
                            </span>
                          } />
                        ))}
                      </InsightSection>

                      {/* Positive Customer Highlights */}
                      <InsightSection
                        icon={<Star className="w-3.5 h-3.5 text-emerald-500" />}
                        title="Positive Customer Highlights"
                        empty={!d.positiveHighlights?.length}
                        emptyText="No positive highlights detected."
                      >
                        {d.positiveHighlights?.map((item: any, i: number) => (
                          <InsightItem key={i} title={item.title} description={item.description} right={
                            <span className="text-xs text-muted-foreground whitespace-nowrap flex-shrink-0">×{item.count}</span>
                          } />
                        ))}
                      </InsightSection>
                    </div>

                    {/* ⑥ Action Items — separate card */}
                    {d.actionItems?.length > 0 && (
                      <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-5">
                        <div className="flex items-center gap-2 mb-4">
                          <div className="w-7 h-7 rounded-lg bg-indigo-100 flex items-center justify-center">
                            <CheckCircle2 className="w-4 h-4 text-indigo-600" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-indigo-900">Recommended Action Items</p>
                            <p className="text-xs text-indigo-600/70">Prioritized next steps for the product team</p>
                          </div>
                        </div>
                        <div className="space-y-2.5">
                          {d.actionItems.map((item: any, i: number) => {
                            const urg = URGENCY_CFG[item.urgency] ?? URGENCY_CFG["next-quarter"];
                            return (
                              <div key={i} className="flex items-start gap-3 rounded-lg bg-white/70 border border-indigo-100 p-3">
                                <span className="text-xs font-bold text-indigo-400 w-5 pt-0.5 flex-shrink-0">{i + 1}.</span>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium text-foreground leading-snug">{item.action}</p>
                                  <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.rationale}</p>
                                </div>
                                <span className={cn("inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border flex-shrink-0 whitespace-nowrap", urg.cls)}>
                                  {urg.icon}{urg.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
            </Card>

            {/* ── Feedback Explorer ── */}
            <Card className="overflow-hidden" ref={explorerRef}>
              <div className="p-5 border-b border-border">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">Feedback Explorer</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {feedbackData ? `${feedbackData.total} results` : "Loading…"}
                      {activeFilters > 0 && <span className="ml-1 text-primary">· {activeFilters} filter{activeFilters > 1 ? "s" : ""} active</span>}
                    </p>
                  </div>
                  {activeFilters > 0 && (
                    <button onClick={clearFilters} className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors">
                      <X className="w-3.5 h-3.5" /> Clear filters
                    </button>
                  )}
                </div>

                {/* Filters */}
                <div className="flex flex-wrap gap-2">
                  {/* Search */}
                  <div className="flex items-center gap-0 rounded-lg border border-border overflow-hidden bg-background flex-1 min-w-48">
                    <div className="px-3 text-muted-foreground"><Search className="w-3.5 h-3.5" /></div>
                    <input
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && applySearch()}
                      placeholder="Search feedback text…"
                      className="flex-1 py-2 pr-3 text-sm bg-transparent outline-none placeholder:text-muted-foreground"
                    />
                    {searchInput && (
                      <button onClick={() => { setSearchInput(""); setSearch(""); }} className="px-2 text-muted-foreground hover:text-foreground">
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <Button variant="ghost" size="sm" className="rounded-none border-l border-border h-full px-3 text-xs" onClick={applySearch}>
                      Search
                    </Button>
                  </div>

                  {/* Sentiment filter */}
                  <div className="relative">
                    <select
                      value={sentimentFilter}
                      onChange={(e) => setSentimentFilter(e.target.value)}
                      className={cn(
                        "appearance-none pl-3 pr-8 py-2 text-sm rounded-lg border border-border bg-background outline-none cursor-pointer",
                        sentimentFilter && "border-primary text-primary"
                      )}
                    >
                      <option value="">All sentiments</option>
                      <option value="positive">Positive</option>
                      <option value="neutral">Neutral</option>
                      <option value="negative">Negative</option>
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>

                  {/* Category filter */}
                  <div className="relative">
                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className={cn(
                        "appearance-none pl-3 pr-8 py-2 text-sm rounded-lg border border-border bg-background outline-none cursor-pointer",
                        categoryFilter && "border-primary text-primary"
                      )}
                    >
                      <option value="">All categories</option>
                      {stats?.categories.map((c) => (
                        <option key={c.category} value={c.category}>{c.category}</option>
                      ))}
                    </select>
                    <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Table */}
              {feedbackLoading ? (
                <div className="p-5 space-y-2">
                  {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12" />)}
                </div>
              ) : !feedbackData?.items.length ? (
                <div className="py-16 text-center">
                  <Search className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-sm text-muted-foreground">No feedback matches your filters.</p>
                  {activeFilters > 0 && (
                    <button onClick={clearFilters} className="mt-2 text-xs text-primary hover:underline">Clear filters</button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-muted/40 border-b border-border">
                        <th className="text-left px-5 py-3 text-xs font-semibold text-muted-foreground w-[38%]">Feedback</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Sentiment</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Category</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Priority</th>
                        <th className="text-left px-4 py-3 text-xs font-semibold text-muted-foreground">Feature Req.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {feedbackData.items.map((row) => (
                        <tr key={row.feedback_id} className="hover:bg-muted/20 transition-colors group">
                          <td className="px-5 py-3 max-w-0">
                            <p className="text-sm text-foreground line-clamp-2 leading-snug" title={row.feedback_text}>
                              {row.feedback_text}
                            </p>
                            {row.ai_summary && (
                              <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1 italic">{row.ai_summary}</p>
                            )}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap"><SentimentBadge value={row.sentiment} /></td>
                          <td className="px-4 py-3">
                            {row.category ? (
                              <div>
                                <span className="text-sm text-foreground">{row.category}</span>
                                {row.subcategory && <p className="text-xs text-muted-foreground">{row.subcategory}</p>}
                              </div>
                            ) : <span className="text-muted-foreground text-xs">—</span>}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap"><PriorityBadge value={row.priority} /></td>
                          <td className="px-4 py-3">
                            {row.feature_request === true ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-full">
                                <Zap className="w-3 h-3" /> Yes
                              </span>
                            ) : (
                              <span className="text-muted-foreground text-xs">No</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {feedbackData.total > feedbackData.items.length && (
                    <div className="px-5 py-3 text-xs text-center text-muted-foreground border-t border-border bg-muted/20">
                      Showing {feedbackData.items.length} of {feedbackData.total} results
                    </div>
                  )}
                </div>
              )}
            </Card>
          </>
        )}
      </div>
    </Layout>
  );
}

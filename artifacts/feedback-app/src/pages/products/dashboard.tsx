import { useParams, Link } from "wouter";
import {
  useGetProduct,
  useGetDashboard,
  useGetFeedbackByCategory,
  useGetSentimentTrend,
  useListUploads,
  getGetProductQueryKey,
  getGetDashboardQueryKey,
  getGetFeedbackByCategoryQueryKey,
  getGetSentimentTrendQueryKey,
  getListUploadsQueryKey,
} from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { MessageSquare, UploadCloud, TrendingUp, CheckCircle, AlertCircle, Clock, Loader2, BarChart3 } from "lucide-react";
import { cn } from "@/lib/utils";

const SENTIMENT_COLORS = {
  positive: "#10b981",
  neutral: "#94a3b8",
  negative: "#f43f5e",
};

const CATEGORY_COLORS = [
  "#6366f1", "#10b981", "#f59e0b", "#f43f5e", "#8b5cf6", "#06b6d4",
];

function StatCard({ label, value, icon, sub }: { label: string; value: number | string; icon: React.ReactNode; sub?: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">{label}</span>
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center text-primary">
          {icon}
        </div>
      </div>
      <div className="text-3xl font-bold text-foreground tracking-tight">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-1">{sub}</div>}
    </Card>
  );
}

function UploadStatusBadge({ status }: { status: string }) {
  const cfg = {
    completed: { icon: <CheckCircle className="w-3 h-3" />, cls: "text-emerald-700 bg-emerald-50 border-emerald-200" },
    processing: { icon: <Loader2 className="w-3 h-3 animate-spin" />, cls: "text-blue-700 bg-blue-50 border-blue-200" },
    failed: { icon: <AlertCircle className="w-3 h-3" />, cls: "text-red-700 bg-red-50 border-red-200" },
    pending: { icon: <Clock className="w-3 h-3" />, cls: "text-amber-700 bg-amber-50 border-amber-200" },
  }[status] ?? { icon: null, cls: "text-muted-foreground bg-muted border-border" };

  return (
    <span className={cn("flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border capitalize", cfg.cls)}>
      {cfg.icon}
      {status}
    </span>
  );
}

export default function DashboardPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);

  const { data: product } = useGetProduct(productId, {
    query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) },
  });
  const { data: dashboard, isLoading: dashLoading } = useGetDashboard(productId, {
    query: { enabled: !!productId, queryKey: getGetDashboardQueryKey(productId) },
  });
  const { data: byCategory } = useGetFeedbackByCategory(productId, {
    query: { enabled: !!productId, queryKey: getGetFeedbackByCategoryQueryKey(productId) },
  });
  const { data: sentimentTrend } = useGetSentimentTrend(productId, {
    query: { enabled: !!productId, queryKey: getGetSentimentTrendQueryKey(productId) },
  });
  const { data: uploads } = useListUploads(productId, {
    query: { enabled: !!productId, queryKey: getListUploadsQueryKey(productId) },
  });

  const sentimentPieData = dashboard
    ? [
        { name: "Positive", value: dashboard.sentimentBreakdown.positive, color: SENTIMENT_COLORS.positive },
        { name: "Neutral", value: dashboard.sentimentBreakdown.neutral, color: SENTIMENT_COLORS.neutral },
        { name: "Negative", value: dashboard.sentimentBreakdown.negative, color: SENTIMENT_COLORS.negative },
      ].filter((d) => d.value > 0)
    : [];

  const noData = !dashboard || (dashboard.totalFeedback === 0 && dashboard.totalUploads === 0);

  return (
    <Layout productId={productId}>
      <div className="p-8">
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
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
          <Link href={`/products/${productId}/upload`}>
            <Button variant="outline" className="gap-2">
              <UploadCloud className="w-4 h-4" />
              Upload CSV
            </Button>
          </Link>
        </div>

        {dashLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-28 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : noData ? (
          <div className="flex flex-col items-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-accent flex items-center justify-center mb-5">
              <BarChart3 className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-2">No data yet</h2>
            <p className="text-muted-foreground text-sm max-w-xs mb-6">
              Upload customer feedback CSV files to see insights and analytics here.
            </p>
            <Link href={`/products/${productId}/upload`}>
              <Button className="gap-2">
                <UploadCloud className="w-4 h-4" />
                Upload Feedback CSV
              </Button>
            </Link>
          </div>
        ) : (
          <>
            {/* Stat cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <StatCard
                label="Total Feedback"
                value={dashboard!.totalFeedback}
                icon={<MessageSquare className="w-4 h-4" />}
              />
              <StatCard
                label="Uploads"
                value={dashboard!.totalUploads}
                icon={<UploadCloud className="w-4 h-4" />}
              />
              <StatCard
                label="Positive"
                value={dashboard!.sentimentBreakdown.positive}
                icon={<TrendingUp className="w-4 h-4" />}
                sub={dashboard!.totalFeedback > 0
                  ? `${Math.round((dashboard!.sentimentBreakdown.positive / dashboard!.totalFeedback) * 100)}% of total`
                  : undefined}
              />
              <StatCard
                label="Negative"
                value={dashboard!.sentimentBreakdown.negative}
                icon={<AlertCircle className="w-4 h-4" />}
                sub={dashboard!.totalFeedback > 0
                  ? `${Math.round((dashboard!.sentimentBreakdown.negative / dashboard!.totalFeedback) * 100)}% of total`
                  : undefined}
              />
            </div>

            {/* Charts row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
              {/* Sentiment Pie */}
              {sentimentPieData.length > 0 && (
                <Card className="p-5">
                  <h3 className="text-sm font-semibold text-foreground mb-4">Sentiment Breakdown</h3>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sentimentPieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={80}
                          paddingAngle={2}
                          dataKey="value"
                        >
                          {sentimentPieData.map((entry, index) => (
                            <Cell key={index} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{ borderRadius: 8, border: "1px solid hsl(220 15% 88%)", fontSize: 12 }}
                        />
                        <Legend iconType="circle" iconSize={8} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              )}

              {/* Category bar */}
              {byCategory && byCategory.length > 0 && (
                <Card className="p-5 lg:col-span-2">
                  <h3 className="text-sm font-semibold text-foreground mb-4">Feedback by Category</h3>
                  <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={byCategory} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 15% 92%)" vertical={false} />
                        <XAxis dataKey="category" tick={{ fontSize: 11, fill: "hsl(220 15% 50%)" }} />
                        <YAxis tick={{ fontSize: 11, fill: "hsl(220 15% 50%)" }} />
                        <Tooltip
                          contentStyle={{ borderRadius: 8, border: "1px solid hsl(220 15% 88%)", fontSize: 12 }}
                        />
                        <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                          {byCategory.map((_, i) => (
                            <Cell key={i} fill={CATEGORY_COLORS[i % CATEGORY_COLORS.length]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </Card>
              )}
            </div>

            {/* Sentiment trend */}
            {sentimentTrend && sentimentTrend.length > 0 && (
              <Card className="p-5 mb-6">
                <h3 className="text-sm font-semibold text-foreground mb-4">Sentiment Trend</h3>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sentimentTrend} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 15% 92%)" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: "hsl(220 15% 50%)" }} />
                      <YAxis tick={{ fontSize: 11, fill: "hsl(220 15% 50%)" }} />
                      <Tooltip
                        contentStyle={{ borderRadius: 8, border: "1px solid hsl(220 15% 88%)", fontSize: 12 }}
                      />
                      <Legend iconType="circle" iconSize={8} />
                      <Line type="monotone" dataKey="positive" stroke={SENTIMENT_COLORS.positive} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="neutral" stroke={SENTIMENT_COLORS.neutral} strokeWidth={2} dot={false} />
                      <Line type="monotone" dataKey="negative" stroke={SENTIMENT_COLORS.negative} strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            )}

            {/* Recent uploads */}
            {uploads && uploads.length > 0 && (
              <Card className="p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-semibold text-foreground">Recent Uploads</h3>
                  <Link href={`/products/${productId}/upload`}>
                    <span className="text-xs text-primary hover:underline cursor-pointer">View all</span>
                  </Link>
                </div>
                <div className="space-y-2">
                  {uploads.slice(0, 5).map((upload) => (
                    <div key={upload.id} className="flex items-center gap-3 py-2">
                      <div className="w-7 h-7 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                        <UploadCloud className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{upload.filename}</p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(upload.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                        </p>
                      </div>
                      <UploadStatusBadge status={upload.status} />
                    </div>
                  ))}
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}

import { useParams } from "wouter";
import {
  useGetProduct,
  useListFeedbackItems,
  getGetProductQueryKey,
  getListFeedbackItemsQueryKey,
} from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { Badge } from "@/components/ui/badge";
import { MessageSquare } from "lucide-react";
import { cn } from "@/lib/utils";

function SentimentBadge({ sentiment }: { sentiment: string | null | undefined }) {
  if (!sentiment) return <span className="text-xs text-muted-foreground">—</span>;
  const cfg = {
    positive: "text-emerald-700 bg-emerald-50 border-emerald-200",
    neutral: "text-slate-600 bg-slate-50 border-slate-200",
    negative: "text-red-700 bg-red-50 border-red-200",
  }[sentiment] ?? "text-muted-foreground bg-muted border-border";

  return (
    <span className={cn("text-xs font-medium px-2 py-0.5 rounded-full border capitalize", cfg)}>
      {sentiment}
    </span>
  );
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function FeedbackPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);

  const { data: product } = useGetProduct(productId, {
    query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) },
  });
  const { data: feedback, isLoading } = useListFeedbackItems(productId, {
    query: { enabled: !!productId, queryKey: getListFeedbackItemsQueryKey(productId) },
  });

  return (
    <Layout productId={productId}>
      <div className="p-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Feedback</h1>
          <p className="text-muted-foreground text-sm mt-1">
            All customer feedback for{" "}
            <span className="font-medium text-foreground">{product?.name}</span>.
          </p>
        </div>

        {/* Count badge */}
        {feedback && feedback.length > 0 && (
          <div className="mb-4 flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              {feedback.length} item{feedback.length !== 1 ? "s" : ""}
            </Badge>
          </div>
        )}

        {/* Table */}
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-16 rounded-lg bg-muted animate-pulse" />
            ))}
          </div>
        ) : !feedback || feedback.length === 0 ? (
          <div className="flex flex-col items-center py-24 text-center">
            <div className="w-14 h-14 rounded-2xl bg-accent flex items-center justify-center mb-4">
              <MessageSquare className="w-7 h-7 text-primary" />
            </div>
            <h2 className="text-base font-semibold text-foreground mb-2">No feedback yet</h2>
            <p className="text-muted-foreground text-sm max-w-xs">
              Upload a CSV file to start importing and analyzing customer feedback.
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-border overflow-hidden bg-card">
            {/* Table header */}
            <div className="grid grid-cols-[1fr_120px_120px_100px] gap-4 px-5 py-3 bg-muted/50 border-b border-border">
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Feedback</span>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Sentiment</span>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Category</span>
              <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Date</span>
            </div>

            {/* Rows */}
            <div className="divide-y divide-border">
              {feedback.map((item, i) => (
                <div
                  key={item.id}
                  className="grid grid-cols-[1fr_120px_120px_100px] gap-4 px-5 py-4 hover:bg-muted/30 transition-colors stagger-item"
                >
                  <div className="min-w-0">
                    <p className="text-sm text-foreground leading-relaxed line-clamp-2">{item.text}</p>
                    {item.summary && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1 italic">{item.summary}</p>
                    )}
                  </div>
                  <div className="flex items-start pt-0.5">
                    <SentimentBadge sentiment={item.sentiment} />
                  </div>
                  <div className="flex items-start pt-0.5">
                    {item.category ? (
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {item.category}
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </div>
                  <div className="flex items-start pt-0.5">
                    <span className="text-xs text-muted-foreground">{formatDate(item.createdAt)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}

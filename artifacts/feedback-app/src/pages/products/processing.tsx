import { useEffect, useRef, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useGetProduct } from "@workspace/api-client-react";
import { getGetProductQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CheckCircle,
  XCircle,
  AlertTriangle,
  Loader2,
  BarChart2,
  ArrowRight,
  Sparkles,
  Database,
  FileText,
  Brain,
  SkipForward,
} from "lucide-react";
import { cn } from "@/lib/utils";

type SSEEvent =
  | { type: "status"; message: string; progress: number; total?: number; skipped?: number }
  | { type: "item_done"; feedback_id: string; analysis: Record<string, unknown>; processed: number; total: number; progress: number }
  | { type: "item_error"; feedback_id: string; error: string; processed: number; failed: number; total: number }
  | { type: "done"; processed: number; skipped: number; failed: number; total: number; progress: number }
  | { type: "error"; message: string };

type Phase = "idle" | "running" | "done" | "failed";

type LogEntry = { id: number; kind: "info" | "success" | "error" | "skip"; text: string };

export default function ProcessingPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);
  const [, navigate] = useLocation();

  const { data: product } = useGetProduct(productId, {
    query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) },
  });

  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [statusMsg, setStatusMsg] = useState("Waiting to start…");
  const [processed, setProcessed] = useState(0);
  const [skipped, setSkipped] = useState(0);
  const [failed, setFailed] = useState(0);
  const [total, setTotal] = useState(0);
  const [log, setLog] = useState<LogEntry[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const logCounter = useRef(0);

  function addLog(kind: LogEntry["kind"], text: string) {
    const id = ++logCounter.current;
    setLog((prev) => [...prev.slice(-49), { id, kind, text }]);
  }

  useEffect(() => {
    if (!product?.name) return;
    if (phase !== "idle") return;

    setPhase("running");
    setStatusMsg("Connecting to AI pipeline…");

    const abortController = new AbortController();

    (async () => {
      try {
        const response = await fetch("/api/supabase/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ productName: product.name }),
          signal: abortController.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`Server error ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const evt: SSEEvent = JSON.parse(line.slice(6));
              handleEvent(evt);
            } catch {
              // malformed chunk — ignore
            }
          }
        }
      } catch (err: any) {
        if (err.name === "AbortError") return;
        setPhase("failed");
        setErrorMsg(err.message ?? "Connection failed");
      }
    })();

    return () => abortController.abort();
  }, [product?.name]);

  function handleEvent(evt: SSEEvent) {
    switch (evt.type) {
      case "status":
        setStatusMsg(evt.message);
        setProgress(evt.progress);
        if (evt.total !== undefined) setTotal(evt.total);
        if (evt.skipped !== undefined) setSkipped(evt.skipped);
        addLog("info", evt.message);
        break;

      case "item_done":
        setProcessed(evt.processed);
        setTotal(evt.total);
        setProgress(evt.progress);
        setStatusMsg(`Analyzed ${evt.processed} / ${evt.total} rows…`);
        addLog(
          "success",
          `✓ ${evt.feedback_id} → ${(evt.analysis as any).sentiment} · ${(evt.analysis as any).category}`
        );
        break;

      case "item_error":
        setFailed(evt.failed);
        addLog("error", `✗ ${evt.feedback_id}: ${evt.error}`);
        break;

      case "done":
        setPhase("done");
        setProgress(100);
        setProcessed(evt.processed);
        setSkipped(evt.skipped);
        setFailed(evt.failed);
        setTotal(evt.total);
        setStatusMsg("Analysis complete!");
        addLog(
          "info",
          `Done — ${evt.processed} analyzed, ${evt.skipped} skipped, ${evt.failed} failed`
        );
        break;

      case "error":
        setPhase("failed");
        setErrorMsg(evt.message);
        addLog("error", `Error: ${evt.message}`);
        break;
    }

    // scroll log to bottom
    setTimeout(() => {
      if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
    }, 20);
  }

  const isDone = phase === "done";
  const isFailed = phase === "failed";
  const isRunning = phase === "running";

  return (
    <Layout productId={productId}>
      <div className="p-8 max-w-2xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">AI Analysis</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Running sentiment & category analysis for{" "}
            <span className="font-medium text-foreground">{product?.name ?? "…"}</span>
          </p>
        </div>

        {/* Main progress card */}
        <Card className="p-6 space-y-5">
          {/* Header row */}
          <div className="flex items-center gap-3">
            <div className={cn(
              "w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0",
              isDone ? "bg-emerald-100" : isFailed ? "bg-destructive/10" : "bg-primary/10"
            )}>
              {isDone ? (
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              ) : isFailed ? (
                <XCircle className="w-5 h-5 text-destructive" />
              ) : (
                <Loader2 className="w-5 h-5 text-primary animate-spin" />
              )}
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">{statusMsg}</p>
              {isRunning && total > 0 && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {processed} of {total} analyzed
                  {skipped > 0 && ` · ${skipped} skipped (already done)`}
                </p>
              )}
              {isDone && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {processed} analyzed · {skipped} skipped · {failed} failed
                </p>
              )}
            </div>
          </div>

          {/* Progress bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>
                {isRunning ? "Processing…" : isDone ? "Complete" : isFailed ? "Failed" : "Waiting"}
              </span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-border overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all duration-500 ease-out",
                  isDone ? "bg-emerald-500" : isFailed ? "bg-destructive" : "bg-primary"
                )}
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Stats row */}
          {(isRunning || isDone) && total > 0 && (
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-muted/50 p-3 text-center">
                <div className="flex items-center justify-center gap-1.5 text-emerald-600 mb-1">
                  <Brain className="w-3.5 h-3.5" />
                  <span className="text-xs font-medium">Analyzed</span>
                </div>
                <p className="text-xl font-bold text-foreground">{processed}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3 text-center">
                <div className="flex items-center justify-center gap-1.5 text-blue-500 mb-1">
                  <SkipForward className="w-3.5 h-3.5" />
                  <span className="text-xs font-medium">Skipped</span>
                </div>
                <p className="text-xl font-bold text-foreground">{skipped}</p>
              </div>
              <div className="rounded-lg bg-muted/50 p-3 text-center">
                <div className="flex items-center justify-center gap-1.5 text-destructive mb-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span className="text-xs font-medium">Failed</span>
                </div>
                <p className="text-xl font-bold text-foreground">{failed}</p>
              </div>
            </div>
          )}

          {/* Error message */}
          {isFailed && errorMsg && (
            <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
              <XCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Activity log */}
          {log.length > 0 && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Activity log</p>
              <div
                ref={logRef}
                className="h-36 overflow-y-auto rounded-lg bg-muted/30 border border-border p-2.5 space-y-0.5 font-mono text-[11px]"
              >
                {log.map((entry) => (
                  <div
                    key={entry.id}
                    className={cn(
                      "leading-relaxed",
                      entry.kind === "success" && "text-emerald-700",
                      entry.kind === "error" && "text-destructive",
                      entry.kind === "skip" && "text-blue-600",
                      entry.kind === "info" && "text-muted-foreground"
                    )}
                  >
                    {entry.text}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Info card — only while running */}
        {isRunning && (
          <Card className="p-4 bg-blue-50/50 border-blue-100">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
                <Sparkles className="w-4 h-4 text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-medium text-blue-900">Powered by GPT</p>
                <p className="text-xs text-blue-700 mt-0.5 leading-relaxed">
                  Each feedback row is classified for sentiment, category, subcategory, priority, and whether it's a feature request.
                  Already-processed rows are automatically skipped.
                </p>
              </div>
            </div>
          </Card>
        )}

        {/* CTA buttons */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Button
            onClick={() => navigate(`/products/${productId}/dashboard`)}
            className="gap-2"
            disabled={!isDone}
          >
            <BarChart2 className="w-4 h-4" />
            View Dashboard
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(`/products/${productId}/feedback`)}
            className="gap-2"
            disabled={!isDone}
          >
            <FileText className="w-4 h-4" />
            View Feedback
          </Button>
          <Button
            variant="ghost"
            onClick={() => navigate(`/products/${productId}/upload`)}
            className="gap-2 text-muted-foreground"
          >
            <Database className="w-4 h-4" />
            Upload another file
          </Button>
        </div>
      </div>
    </Layout>
  );
}

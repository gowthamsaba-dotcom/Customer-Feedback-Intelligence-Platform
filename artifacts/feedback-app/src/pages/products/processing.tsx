import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useGetProduct } from "@workspace/api-client-react";
import { getGetProductQueryKey } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  CheckCircle,
  Clock,
  Loader2,
  BarChart2,
  ArrowRight,
  Sparkles,
  Database,
  FileText,
} from "lucide-react";
import { cn } from "@/lib/utils";

type Step = {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  duration: number;
};

const STEPS: Step[] = [
  {
    id: "saving",
    label: "Rows saved to Supabase",
    description: "All valid feedback rows have been persisted.",
    icon: <Database className="w-4 h-4" />,
    duration: 600,
  },
  {
    id: "queued",
    label: "Analysis queued",
    description: "Rows are queued for AI sentiment & category analysis.",
    icon: <Clock className="w-4 h-4" />,
    duration: 900,
  },
  {
    id: "processing",
    label: "AI processing",
    description: "Sentiment, category, and priority are being classified.",
    icon: <Sparkles className="w-4 h-4" />,
    duration: 1400,
  },
  {
    id: "done",
    label: "Results ready",
    description: "Feedback analysis is complete and available on the dashboard.",
    icon: <CheckCircle className="w-4 h-4" />,
    duration: 0,
  },
];

export default function ProcessingPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);
  const [, navigate] = useLocation();

  const { data: product } = useGetProduct(productId, {
    query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) },
  });

  const [currentStep, setCurrentStep] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let step = 0;

    function advance() {
      if (step >= STEPS.length - 1) {
        setCurrentStep(STEPS.length - 1);
        setDone(true);
        return;
      }
      step++;
      setCurrentStep(step);
      if (STEPS[step].duration > 0) {
        setTimeout(advance, STEPS[step].duration);
      } else {
        setDone(true);
      }
    }

    const timer = setTimeout(advance, STEPS[0].duration);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Layout productId={productId}>
      <div className="p-8 max-w-2xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Processing Feedback</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Your CSV has been uploaded for{" "}
            <span className="font-medium text-foreground">{product?.name}</span>.
          </p>
        </div>

        {/* Progress card */}
        <Card className="p-6">
          <div className="flex items-center gap-3 mb-6">
            {done ? (
              <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <Loader2 className="w-5 h-5 text-primary animate-spin" />
              </div>
            )}
            <div>
              <p className="text-sm font-semibold text-foreground">
                {done ? "Processing complete" : "Processing your feedback…"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {done
                  ? "All steps finished successfully."
                  : STEPS[currentStep]?.description}
              </p>
            </div>
          </div>

          {/* Overall progress bar */}
          <div className="h-1.5 w-full rounded-full bg-border overflow-hidden mb-6">
            <div
              className="h-full rounded-full transition-all duration-700 ease-out"
              style={{
                width: `${Math.round(((currentStep + (done ? 1 : 0)) / STEPS.length) * 100)}%`,
                background: done
                  ? "rgb(16 185 129)"
                  : "hsl(var(--primary))",
              }}
            />
          </div>

          {/* Steps */}
          <ol className="space-y-4">
            {STEPS.map((step, i) => {
              const isComplete = i < currentStep || done;
              const isActive = i === currentStep && !done;
              return (
                <li key={step.id} className="flex items-start gap-3">
                  <div className={cn(
                    "w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 transition-all duration-300",
                    isComplete
                      ? "bg-emerald-100 text-emerald-600"
                      : isActive
                      ? "bg-primary/10 text-primary"
                      : "bg-muted text-muted-foreground"
                  )}>
                    {isComplete ? (
                      <CheckCircle className="w-3.5 h-3.5" />
                    ) : isActive ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      step.icon
                    )}
                  </div>
                  <div className="flex-1 pt-0.5">
                    <p className={cn(
                      "text-sm font-medium transition-colors",
                      isComplete ? "text-emerald-700" : isActive ? "text-foreground" : "text-muted-foreground"
                    )}>
                      {step.label}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                  </div>
                  {isComplete && (
                    <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0 mt-0.5" />
                  )}
                </li>
              );
            })}
          </ol>
        </Card>

        {/* Info card */}
        <Card className="p-4 bg-blue-50/50 border-blue-100">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-4 h-4 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-medium text-blue-900">What happens next?</p>
              <p className="text-xs text-blue-700 mt-0.5 leading-relaxed">
                Each feedback row will be analyzed for sentiment, category, subcategory, and priority.
                Results will appear on your dashboard and feedback table automatically.
              </p>
            </div>
          </div>
        </Card>

        {/* CTA buttons */}
        <div className="flex items-center gap-3 pt-2">
          <Button
            onClick={() => navigate(`/products/${productId}/dashboard`)}
            className="gap-2"
            disabled={!done}
          >
            <BarChart2 className="w-4 h-4" />
            View Dashboard
            <ArrowRight className="w-4 h-4" />
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate(`/products/${productId}/feedback`)}
            className="gap-2"
            disabled={!done}
          >
            <FileText className="w-4 h-4" />
            View Feedback
          </Button>
          <Button
            variant="ghost"
            onClick={() => navigate(`/products/${productId}/upload`)}
            className="gap-2 text-muted-foreground"
          >
            Upload another file
          </Button>
        </div>
      </div>
    </Layout>
  );
}

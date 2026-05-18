import { useState, useRef, useCallback } from "react";
import { useParams } from "wouter";
import {
  useGetProduct,
  useListUploads,
  useCreateUpload,
  getGetProductQueryKey,
  getListUploadsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UploadCloud, FileText, CheckCircle, AlertCircle, Clock, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

function statusConfig(status: string) {
  switch (status) {
    case "completed":
      return { icon: <CheckCircle className="w-3.5 h-3.5" />, label: "Completed", variant: "default" as const, cls: "text-emerald-700 bg-emerald-50 border-emerald-200" };
    case "processing":
      return { icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />, label: "Processing", variant: "secondary" as const, cls: "text-blue-700 bg-blue-50 border-blue-200" };
    case "failed":
      return { icon: <AlertCircle className="w-3.5 h-3.5" />, label: "Failed", variant: "destructive" as const, cls: "text-red-700 bg-red-50 border-red-200" };
    default:
      return { icon: <Clock className="w-3.5 h-3.5" />, label: "Pending", variant: "secondary" as const, cls: "text-amber-700 bg-amber-50 border-amber-200" };
  }
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function UploadPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);
  const queryClient = useQueryClient();

  const { data: product } = useGetProduct(productId, {
    query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) },
  });
  const { data: uploads, isLoading: uploadsLoading } = useListUploads(productId, {
    query: { enabled: !!productId, queryKey: getListUploadsQueryKey(productId) },
  });
  const createUpload = useCreateUpload();

  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploaded, setUploaded] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function validateFile(file: File): string | null {
    if (!file.name.endsWith(".csv") && file.type !== "text/csv") {
      return "Please upload a CSV file.";
    }
    if (file.size > 50 * 1024 * 1024) {
      return "File must be under 50MB.";
    }
    return null;
  }

  function handleFile(file: File) {
    const err = validateFile(file);
    if (err) {
      setError(err);
      setSelectedFile(null);
      return;
    }
    setError(null);
    setSelectedFile(file);
    setUploaded(false);
  }

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, []);

  function handleFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  }

  function handleUpload() {
    if (!selectedFile) return;
    createUpload.mutate(
      {
        productId,
        data: { filename: selectedFile.name, rowCount: 0 },
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListUploadsQueryKey(productId) });
          queryClient.invalidateQueries({ queryKey: getGetProductQueryKey(productId) });
          setSelectedFile(null);
          setUploaded(true);
          if (fileInputRef.current) fileInputRef.current.value = "";
        },
      }
    );
  }

  return (
    <Layout productId={productId}>
      <div className="p-8 max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-foreground tracking-tight">
            Upload Feedback
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Upload a CSV file containing customer feedback for{" "}
            <span className="font-medium text-foreground">{product?.name}</span>.
          </p>
        </div>

        {/* Upload Zone */}
        <Card className="p-0 overflow-hidden mb-6">
          <div className="p-6 border-b border-border">
            <h2 className="text-sm font-semibold text-foreground mb-4">Upload CSV</h2>

            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-200",
                isDragging
                  ? "border-primary bg-accent/50 scale-[1.01]"
                  : selectedFile
                  ? "border-emerald-300 bg-emerald-50/50"
                  : "border-border hover:border-primary/40 hover:bg-accent/30"
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={handleFileInput}
              />

              {selectedFile ? (
                <>
                  <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
                    <FileText className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div className="text-center">
                    <p className="font-medium text-foreground text-sm">{selectedFile.name}</p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      {(selectedFile.size / 1024).toFixed(1)} KB — ready to upload
                    </p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setUploaded(false); }}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <>
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center transition-colors",
                    isDragging ? "bg-primary/10" : "bg-muted"
                  )}>
                    <UploadCloud className={cn("w-6 h-6", isDragging ? "text-primary" : "text-muted-foreground")} />
                  </div>
                  <div className="text-center">
                    <p className="font-medium text-foreground text-sm">
                      {isDragging ? "Drop your file here" : "Drag & drop or click to browse"}
                    </p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      CSV files only, up to 50MB
                    </p>
                  </div>
                </>
              )}
            </div>

            {error && (
              <div className="mt-3 flex items-center gap-2 text-destructive text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                {error}
              </div>
            )}

            {uploaded && !selectedFile && (
              <div className="mt-3 flex items-center gap-2 text-emerald-700 text-sm">
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                File uploaded successfully.
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-muted/30 flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Your CSV should have a column with customer feedback text.
            </p>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || createUpload.isPending}
              className="gap-2"
            >
              {createUpload.isPending ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Uploading...</>
              ) : (
                <><UploadCloud className="w-4 h-4" /> Upload</>
              )}
            </Button>
          </div>
        </Card>

        {/* Upload History */}
        <div>
          <h2 className="text-sm font-semibold text-foreground mb-3">Upload History</h2>

          {uploadsLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => (
                <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />
              ))}
            </div>
          ) : !uploads || uploads.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center text-muted-foreground">
              <UploadCloud className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-sm">No uploads yet. Upload your first CSV above.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {uploads.map((upload, i) => {
                const cfg = statusConfig(upload.status);
                return (
                  <div
                    key={upload.id}
                    className="flex items-center gap-4 px-4 py-3 rounded-lg border border-border bg-card stagger-item"
                  >
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{upload.filename}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(upload.createdAt)}</p>
                    </div>
                    <div className={cn("flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border", cfg.cls)}>
                      {cfg.icon}
                      {cfg.label}
                    </div>
                    {upload.rowCount > 0 && (
                      <span className="text-xs text-muted-foreground">{upload.rowCount} rows</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}

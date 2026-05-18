import { useState, useRef, useCallback } from "react";
import { useParams, useLocation } from "wouter";
import Papa from "papaparse";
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
import {
  UploadCloud,
  FileText,
  CheckCircle,
  AlertCircle,
  Clock,
  Loader2,
  X,
  ChevronRight,
  Info,
} from "lucide-react";
import { cn } from "@/lib/utils";

const REQUIRED_COLUMNS = [
  "feedback_id",
  "product_name",
  "feedback_text",
  "feedback_source",
  "created_date",
] as const;

type CsvRow = Record<string, string>;
type ValidationError = { type: "schema" | "row"; message: string; row?: number };

function statusConfig(status: string) {
  switch (status) {
    case "completed":
      return { icon: <CheckCircle className="w-3.5 h-3.5" />, label: "Completed", cls: "text-emerald-700 bg-emerald-50 border-emerald-200" };
    case "processing":
      return { icon: <Loader2 className="w-3.5 h-3.5 animate-spin" />, label: "Processing", cls: "text-blue-700 bg-blue-50 border-blue-200" };
    case "failed":
      return { icon: <AlertCircle className="w-3.5 h-3.5" />, label: "Failed", cls: "text-red-700 bg-red-50 border-red-200" };
    default:
      return { icon: <Clock className="w-3.5 h-3.5" />, label: "Pending", cls: "text-amber-700 bg-amber-50 border-amber-200" };
  }
}

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function truncate(str: string, n = 60) {
  return str.length > n ? str.slice(0, n) + "…" : str;
}

export default function UploadPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);
  const [, navigate] = useLocation();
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
  const [parsedRows, setParsedRows] = useState<CsvRow[]>([]);
  const [validationErrors, setValidationErrors] = useState<ValidationError[]>([]);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [uploading, setUploading] = useState(false);
  const [uploadDone, setUploadDone] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function resetState() {
    setSelectedFile(null);
    setParsedRows([]);
    setValidationErrors([]);
    setUploadProgress(0);
    setUploading(false);
    setUploadDone(false);
    setUploadError(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function parseAndValidate(file: File) {
    if (!file.name.endsWith(".csv") && file.type !== "text/csv" && file.type !== "application/vnd.ms-excel") {
      setValidationErrors([{ type: "schema", message: "Only CSV files are accepted." }]);
      return;
    }

    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const headers = results.meta.fields ?? [];
        const missing = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));

        if (missing.length > 0) {
          setValidationErrors([{
            type: "schema",
            message: `Missing required column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}`,
          }]);
          setParsedRows([]);
          return;
        }

        const errors: ValidationError[] = [];
        const validRows: CsvRow[] = [];

        results.data.forEach((row, i) => {
          const rowNum = i + 2;
          const rowErrors: string[] = [];
          for (const col of REQUIRED_COLUMNS) {
            if (!row[col] || row[col].trim() === "") {
              rowErrors.push(`"${col}" is empty`);
            }
          }
          if (rowErrors.length > 0) {
            errors.push({ type: "row", message: rowErrors.join(", "), row: rowNum });
          } else {
            validRows.push(row);
          }
        });

        setValidationErrors(errors);
        setParsedRows(validRows);
        setUploadDone(false);
        setUploadError(null);
      },
      error: (err) => {
        setValidationErrors([{ type: "schema", message: `Failed to parse CSV: ${err.message}` }]);
      },
    });
  }

  function handleFile(file: File) {
    resetState();
    setSelectedFile(file);
    parseAndValidate(file);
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

  async function handleUpload() {
    if (!selectedFile || parsedRows.length === 0 || uploading) return;

    const schemaErrors = validationErrors.filter((e) => e.type === "schema");
    if (schemaErrors.length > 0) return;

    setUploading(true);
    setUploadProgress(0);
    setUploadError(null);

    const BATCH_SIZE = 50;
    const batches: CsvRow[][] = [];
    for (let i = 0; i < parsedRows.length; i += BATCH_SIZE) {
      batches.push(parsedRows.slice(i, i + BATCH_SIZE));
    }

    try {
      for (let b = 0; b < batches.length; b++) {
        const batch = batches[b];
        const items = batch.map((row) => ({
          feedback_id: row.feedback_id.trim(),
          product_name: row.product_name.trim(),
          feedback_text: row.feedback_text.trim(),
          feedback_source: row.feedback_source.trim(),
          created_date: row.created_date.trim(),
          rating: row.rating ? Number(row.rating) || null : null,
        }));

        const res = await fetch("/api/supabase/feedbacks/batch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ items }),
        });

        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.error ?? `Batch ${b + 1} failed (${res.status})`);
        }

        setUploadProgress(Math.round(((b + 1) / batches.length) * 100));
      }

      await createUpload.mutateAsync({
        productId,
        data: { filename: selectedFile.name, rowCount: parsedRows.length },
      });

      queryClient.invalidateQueries({ queryKey: getListUploadsQueryKey(productId) });
      queryClient.invalidateQueries({ queryKey: getGetProductQueryKey(productId) });

      setUploadDone(true);
      setUploading(false);

      setTimeout(() => {
        navigate(`/products/${productId}/processing`);
      }, 1200);
    } catch (err: any) {
      setUploadError(err.message ?? "Upload failed. Please try again.");
      setUploading(false);
    }
  }

  const schemaErrors = validationErrors.filter((e) => e.type === "schema");
  const rowErrors = validationErrors.filter((e) => e.type === "row");
  const isValid = selectedFile && schemaErrors.length === 0 && parsedRows.length > 0;

  return (
    <Layout productId={productId}>
      <div className="p-8 max-w-4xl space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Upload Feedback</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Upload a CSV file containing customer feedback for{" "}
            <span className="font-medium text-foreground">{product?.name}</span>.
          </p>
        </div>

        {/* Drop Zone */}
        <Card className="overflow-hidden">
          <div className="p-6 border-b border-border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-foreground">CSV File</h2>
              {selectedFile && !uploading && (
                <button
                  onClick={resetState}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1 transition-colors"
                >
                  <X className="w-3 h-3" /> Clear
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              onClick={() => !selectedFile && fileInputRef.current?.click()}
              className={cn(
                "border-2 border-dashed rounded-xl p-10 flex flex-col items-center justify-center gap-3 transition-all duration-200",
                !selectedFile && "cursor-pointer",
                isDragging
                  ? "border-primary bg-primary/5 scale-[1.01]"
                  : selectedFile && schemaErrors.length > 0
                  ? "border-destructive/40 bg-destructive/5"
                  : selectedFile && isValid
                  ? "border-emerald-300 bg-emerald-50/50"
                  : selectedFile
                  ? "border-amber-300 bg-amber-50/50"
                  : "border-border hover:border-primary/40 hover:bg-accent/30"
              )}
            >
              <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileInput} />

              {selectedFile ? (
                <>
                  <div className={cn(
                    "w-12 h-12 rounded-xl flex items-center justify-center",
                    schemaErrors.length > 0 ? "bg-destructive/10" : isValid ? "bg-emerald-100" : "bg-amber-100"
                  )}>
                    <FileText className={cn(
                      "w-6 h-6",
                      schemaErrors.length > 0 ? "text-destructive" : isValid ? "text-emerald-600" : "text-amber-600"
                    )} />
                  </div>
                  <div className="text-center">
                    <p className="font-medium text-foreground text-sm">{selectedFile.name}</p>
                    <p className="text-muted-foreground text-xs mt-0.5">
                      {(selectedFile.size / 1024).toFixed(1)} KB
                      {parsedRows.length > 0 && ` · ${parsedRows.length} valid rows`}
                      {rowErrors.length > 0 && ` · ${rowErrors.length} rows skipped`}
                    </p>
                  </div>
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
                      {isDragging ? "Drop your CSV file here" : "Drag & drop or click to browse"}
                    </p>
                    <p className="text-muted-foreground text-xs mt-0.5">CSV files only, up to 50MB</p>
                  </div>
                </>
              )}
            </div>

            {/* Required columns hint */}
            {!selectedFile && (
              <div className="mt-4 flex items-start gap-2 p-3 rounded-lg bg-muted/50 text-xs text-muted-foreground">
                <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
                <div>
                  <span className="font-medium text-foreground">Required columns: </span>
                  {REQUIRED_COLUMNS.join(", ")}
                  <span className="ml-1 text-muted-foreground">(optional: rating)</span>
                </div>
              </div>
            )}

            {/* Schema errors */}
            {schemaErrors.length > 0 && (
              <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-1">
                {schemaErrors.map((e, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm text-destructive">
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{e.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Row-level errors summary */}
            {rowErrors.length > 0 && schemaErrors.length === 0 && (
              <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <div className="flex items-start gap-2 text-sm text-amber-800">
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="font-medium">{rowErrors.length} row{rowErrors.length > 1 ? "s" : ""} with missing fields will be skipped</p>
                    <ul className="mt-1 space-y-0.5 text-xs text-amber-700">
                      {rowErrors.slice(0, 5).map((e, i) => (
                        <li key={i}>Row {e.row}: {e.message}</li>
                      ))}
                      {rowErrors.length > 5 && <li>…and {rowErrors.length - 5} more</li>}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Upload success */}
            {uploadDone && (
              <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">
                <CheckCircle className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium">Upload complete!</span>
                <span className="text-emerald-600">Redirecting to processing…</span>
              </div>
            )}

            {/* Upload error */}
            {uploadError && (
              <div className="mt-4 flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
                <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>

          {/* Progress bar + action */}
          <div className="px-6 py-4 bg-muted/30 space-y-3">
            {uploading && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Saving rows to Supabase…</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-border overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                {isValid
                  ? `${parsedRows.length} rows ready to upload`
                  : "Upload a valid CSV to continue"}
              </p>
              <Button
                onClick={handleUpload}
                disabled={!isValid || uploading || uploadDone}
                className="gap-2"
              >
                {uploading ? (
                  <><Loader2 className="w-4 h-4 animate-spin" /> Uploading…</>
                ) : uploadDone ? (
                  <><CheckCircle className="w-4 h-4" /> Done</>
                ) : (
                  <><UploadCloud className="w-4 h-4" /> Upload to Supabase</>
                )}
              </Button>
            </div>
          </div>
        </Card>

        {/* Preview table */}
        {parsedRows.length > 0 && schemaErrors.length === 0 && (
          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-sm font-semibold text-foreground">Preview</h2>
                <p className="text-xs text-muted-foreground mt-0.5">Showing first {Math.min(parsedRows.length, 10)} of {parsedRows.length} valid rows</p>
              </div>
              <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                {parsedRows.length} rows
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-muted/50 border-b border-border">
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground w-8">#</th>
                    {REQUIRED_COLUMNS.map((col) => (
                      <th key={col} className="text-left px-4 py-2.5 font-medium text-muted-foreground whitespace-nowrap">
                        {col}
                      </th>
                    ))}
                    <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {parsedRows.slice(0, 10).map((row, i) => (
                    <tr key={i} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-2.5 text-muted-foreground">{i + 1}</td>
                      <td className="px-4 py-2.5 font-mono text-foreground">{row.feedback_id}</td>
                      <td className="px-4 py-2.5 text-foreground">{row.product_name}</td>
                      <td className="px-4 py-2.5 text-foreground max-w-[200px]">
                        <span title={row.feedback_text}>{truncate(row.feedback_text, 50)}</span>
                      </td>
                      <td className="px-4 py-2.5 text-foreground">{row.feedback_source}</td>
                      <td className="px-4 py-2.5 text-foreground">{row.created_date}</td>
                      <td className="px-4 py-2.5 text-foreground">{row.rating || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {parsedRows.length > 10 && (
                <div className="px-4 py-3 text-xs text-center text-muted-foreground border-t border-border bg-muted/20">
                  +{parsedRows.length - 10} more rows not shown
                </div>
              )}
            </div>
          </Card>
        )}

        {/* Upload History */}
        <div>
          <h2 className="text-sm font-semibold text-foreground mb-3">Upload History</h2>
          {uploadsLoading ? (
            <div className="space-y-2">
              {[...Array(2)].map((_, i) => <div key={i} className="h-14 rounded-lg bg-muted animate-pulse" />)}
            </div>
          ) : !uploads || uploads.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center text-muted-foreground">
              <UploadCloud className="w-8 h-8 mb-2 opacity-30" />
              <p className="text-sm">No uploads yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {uploads.map((upload) => {
                const cfg = statusConfig(upload.status);
                return (
                  <div key={upload.id} className="flex items-center gap-4 px-4 py-3 rounded-lg border border-border bg-card">
                    <div className="w-8 h-8 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                      <FileText className="w-4 h-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{upload.filename}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(upload.createdAt)}</p>
                    </div>
                    <div className={cn("flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full border", cfg.cls)}>
                      {cfg.icon} {cfg.label}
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

import { useState, useEffect } from "react";
import { useParams, useLocation } from "wouter";
import {
  useGetProduct,
  useUpdateProduct,
  getListProductsQueryKey,
  getGetProductQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Package, Loader2 } from "lucide-react";

export default function EditProductPage() {
  const { id } = useParams<{ id: string }>();
  const productId = parseInt(id, 10);
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();

  const { data: product, isLoading } = useGetProduct(productId, {
    query: { enabled: !!productId, queryKey: getGetProductQueryKey(productId) },
  });

  const updateProduct = useUpdateProduct();

  const [form, setForm] = useState({
    name: "",
    description: "",
    industry: "",
    targetAudience: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (product && !seeded) {
      setForm({
        name: product.name ?? "",
        description: product.description ?? "",
        industry: product.industry ?? "",
        targetAudience: product.targetAudience ?? "",
      });
      setSeeded(true);
    }
  }, [product, seeded]);

  function validate() {
    const e: Record<string, string> = {};
    if (!form.name.trim()) e.name = "Product name is required";
    if (!form.description.trim()) e.description = "Description is required";
    return e;
  }

  function handleChange(field: string, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: "" }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length > 0) {
      setErrors(errs);
      return;
    }
    const data: any = {
      name: form.name.trim(),
      description: form.description.trim(),
    };
    if (form.industry.trim()) data.industry = form.industry.trim();
    if (form.targetAudience.trim()) data.targetAudience = form.targetAudience.trim();

    updateProduct.mutate(
      { id: productId, data },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetProductQueryKey(productId) });
          navigate(`/products/${productId}/dashboard`);
        },
      }
    );
  }

  return (
    <Layout productId={productId}>
      <div className="p-8 max-w-2xl">
        <button
          onClick={() => navigate(`/products/${productId}/dashboard`)}
          className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground transition-colors text-sm mb-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Dashboard
        </button>

        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center">
            <Package className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-foreground tracking-tight">Edit Product Profile</h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Update the details for this product.
            </p>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <Card className="p-6">
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  Product Name <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => handleChange("name", e.target.value)}
                  placeholder="e.g. Acme CRM, Mobile App, Checkout Flow"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                />
                {errors.name && <p className="text-destructive text-xs mt-1">{errors.name}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  Description <span className="text-destructive">*</span>
                </label>
                <textarea
                  value={form.description}
                  onChange={(e) => handleChange("description", e.target.value)}
                  placeholder="What does this product do? Who does it serve?"
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring transition-shadow resize-none"
                />
                {errors.description && <p className="text-destructive text-xs mt-1">{errors.description}</p>}
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  Industry
                  <span className="text-muted-foreground font-normal ml-1">(optional)</span>
                </label>
                <input
                  type="text"
                  value={form.industry}
                  onChange={(e) => handleChange("industry", e.target.value)}
                  placeholder="e.g. SaaS, E-commerce, Healthcare, Finance"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  Target Audience
                  <span className="text-muted-foreground font-normal ml-1">(optional)</span>
                </label>
                <input
                  type="text"
                  value={form.targetAudience}
                  onChange={(e) => handleChange("targetAudience", e.target.value)}
                  placeholder="e.g. Small business owners, Enterprise IT teams"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm placeholder:text-muted-foreground/60 focus:outline-none focus:ring-2 focus:ring-ring transition-shadow"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <Button type="submit" disabled={updateProduct.isPending} className="flex-1">
                  {updateProduct.isPending ? (
                    <><Loader2 className="w-4 h-4 animate-spin mr-2" />Saving…</>
                  ) : "Save Changes"}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => navigate(`/products/${productId}/dashboard`)}
                >
                  Cancel
                </Button>
              </div>

              {updateProduct.isError && (
                <p className="text-destructive text-sm text-center">
                  Failed to save changes. Please try again.
                </p>
              )}
            </form>
          </Card>
        )}
      </div>
    </Layout>
  );
}

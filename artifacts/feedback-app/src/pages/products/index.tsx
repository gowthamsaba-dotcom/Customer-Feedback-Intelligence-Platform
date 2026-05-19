import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useListProducts, useDeleteProduct, getListProductsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Plus, Package, MessageSquare, UploadCloud, ArrowRight, Pencil, Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function ProductsPage() {
  const { data: products, isLoading } = useListProducts();
  const deleteProduct = useDeleteProduct();
  const queryClient = useQueryClient();
  const [, navigate] = useLocation();

  const [deleteTarget, setDeleteTarget] = useState<{ id: number; name: string } | null>(null);

  function handleDeleteConfirm() {
    if (!deleteTarget) return;
    deleteProduct.mutate(
      { id: deleteTarget.id },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListProductsQueryKey() });
          setDeleteTarget(null);
        },
        onError: () => {
          setDeleteTarget(null);
        },
      }
    );
  }

  return (
    <Layout>
      <div className="p-8 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">Products</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Manage your product profiles and analyze customer feedback.
            </p>
          </div>
          <Link href="/products/new">
            <Button className="gap-2">
              <Plus className="w-4 h-4" /> New Product
            </Button>
          </Link>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-muted animate-pulse" />
            ))}
          </div>
        ) : !products || products.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-16 h-16 rounded-2xl bg-accent flex items-center justify-center mb-5">
              <Package className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-2">No products yet</h2>
            <p className="text-muted-foreground text-sm max-w-xs mb-6">
              Create your first product profile to start uploading and analyzing customer feedback.
            </p>
            <Link href="/products/new">
              <Button className="gap-2">
                <Plus className="w-4 h-4" /> Create your first product
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {products.map((product, i) => (
              <Card
                key={product.id}
                className={cn(
                  "p-6 border-border stagger-item group relative transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                )}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                {/* Action buttons — top-right, visible on hover */}
                <div className="absolute top-4 right-4 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/products/${product.id}/edit`);
                    }}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
                    title="Edit product"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      setDeleteTarget({ id: product.id, name: product.name });
                    }}
                    className="w-7 h-7 rounded-md flex items-center justify-center text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                    title="Delete product"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Main card content — clicking navigates to dashboard */}
                <button
                  className="w-full text-left"
                  onClick={() => navigate(`/products/${product.id}/dashboard`)}
                >
                  <div className="flex items-start justify-between mb-4 pr-16">
                    <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center group-hover:bg-primary/10 transition-colors">
                      <Package className="w-5 h-5 text-primary" />
                    </div>
                    <ArrowRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-primary transition-colors" />
                  </div>

                  <h3 className="font-semibold text-foreground text-base mb-1 leading-tight">
                    {product.name}
                  </h3>
                  <p className="text-muted-foreground text-sm mb-4 line-clamp-2 leading-relaxed">
                    {product.description}
                  </p>

                  <div className="flex items-center gap-4">
                    {product.industry && (
                      <Badge variant="secondary" className="text-xs">{product.industry}</Badge>
                    )}
                    <div className="flex items-center gap-3 ml-auto text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MessageSquare className="w-3 h-3" />
                        {product.feedbackCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <UploadCloud className="w-3 h-3" />
                        {product.uploadCount}
                      </span>
                    </div>
                  </div>
                </button>
              </Card>
            ))}

            {/* Add new card */}
            <Link href="/products/new">
              <div className="h-full min-h-[180px] rounded-xl border-2 border-dashed border-border hover:border-primary/40 hover:bg-accent/30 transition-all duration-200 flex flex-col items-center justify-center gap-2 cursor-pointer group">
                <div className="w-9 h-9 rounded-xl bg-muted group-hover:bg-primary/10 flex items-center justify-center transition-colors">
                  <Plus className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                </div>
                <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors font-medium">
                  Add product
                </span>
              </div>
            </Link>
          </div>
        )}
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleteTarget?.name}"?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete the product profile. Any uploaded feedback data and analysis
              associated with this product will not be removed from Supabase but will no longer be
              accessible here. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteProduct.isPending ? "Deleting…" : "Delete Product"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}

import { Link } from "wouter";
import { useListProducts } from "@workspace/api-client-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, Package, BarChart3, MessageSquare, UploadCloud, ArrowRight } from "lucide-react";

export default function ProductsPage() {
  const { data: products, isLoading } = useListProducts();

  return (
    <Layout>
      <div className="p-8 max-w-5xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-foreground tracking-tight">
              Products
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              Manage your product profiles and analyze customer feedback.
            </p>
          </div>
          <Link href="/products/new">
            <Button className="gap-2">
              <Plus className="w-4 h-4" />
              New Product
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
            <h2 className="text-lg font-semibold text-foreground mb-2">
              No products yet
            </h2>
            <p className="text-muted-foreground text-sm max-w-xs mb-6">
              Create your first product profile to start uploading and analyzing customer feedback.
            </p>
            <Link href="/products/new">
              <Button className="gap-2">
                <Plus className="w-4 h-4" />
                Create your first product
              </Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {products.map((product, i) => (
              <Link key={product.id} href={`/products/${product.id}/dashboard`}>
                <Card
                  className={`p-6 cursor-pointer hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 border-border stagger-item group`}
                  style={{ animationDelay: `${i * 50}ms` }}
                >
                  <div className="flex items-start justify-between mb-4">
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
                      <Badge variant="secondary" className="text-xs">
                        {product.industry}
                      </Badge>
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
                </Card>
              </Link>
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
    </Layout>
  );
}

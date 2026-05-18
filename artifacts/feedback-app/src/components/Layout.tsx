import { Link, useRoute, useLocation } from "wouter";
import { BarChart3, UploadCloud, MessageSquare, Package, ChevronRight, Plus, Activity } from "lucide-react";
import { useListProducts } from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  exact?: boolean;
}

function TopNav({ productId }: { productId?: number }) {
  const { data: products } = useListProducts();
  const product = products?.find((p) => p.id === productId);

  const productNav: NavItem[] = productId
    ? [
        {
          label: "Dashboard",
          href: `/products/${productId}/dashboard`,
          icon: <BarChart3 className="w-4 h-4" />,
        },
        {
          label: "Upload",
          href: `/products/${productId}/upload`,
          icon: <UploadCloud className="w-4 h-4" />,
        },
        {
          label: "Feedback",
          href: `/products/${productId}/feedback`,
          icon: <MessageSquare className="w-4 h-4" />,
        },
      ]
    : [];

  return (
    <div className="flex items-center gap-1 text-sm text-sidebar-foreground/60 px-4 py-2">
      {product && (
        <>
          <span className="text-sidebar-foreground/40 text-xs">
            {product.name}
          </span>
          <ChevronRight className="w-3 h-3 text-sidebar-foreground/30" />
        </>
      )}
      {productNav.map((item) => (
        <NavLink key={item.href} item={item} />
      ))}
    </div>
  );
}

function NavLink({ item }: { item: NavItem }) {
  const [isActive] = useRoute(item.href);
  return (
    <Link href={item.href}>
      <span
        className={cn(
          "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-all duration-150 cursor-pointer",
          isActive
            ? "bg-sidebar-accent text-sidebar-accent-foreground"
            : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/60"
        )}
      >
        {item.icon}
        {item.label}
      </span>
    </Link>
  );
}

interface LayoutProps {
  children: React.ReactNode;
  productId?: number;
}

export function Layout({ children, productId }: LayoutProps) {
  const { data: products } = useListProducts();
  const [location] = useLocation();

  const mainNav: NavItem[] = [
    {
      label: "Products",
      href: "/products",
      icon: <Package className="w-4 h-4" />,
      exact: true,
    },
  ];

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Sidebar */}
      <aside className="w-60 flex-shrink-0 bg-sidebar flex flex-col">
        {/* Logo */}
        <div className="px-5 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-sidebar-primary flex items-center justify-center">
              <Activity className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-sidebar-foreground font-semibold text-sm leading-none">
                CFI
              </div>
              <div className="text-sidebar-foreground/40 text-[10px] mt-0.5 leading-none">
                Feedback Intelligence
              </div>
            </div>
          </div>
        </div>

        {/* Main Navigation */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto">
          <div className="space-y-0.5">
            {mainNav.map((item) => (
              <NavLink key={item.href} item={item} />
            ))}
          </div>

          {/* Products list in sidebar */}
          {products && products.length > 0 && (
            <div className="mt-6">
              <div className="px-3 mb-2 text-[10px] font-semibold tracking-wider uppercase text-sidebar-foreground/30">
                Your Products
              </div>
              <div className="space-y-0.5">
                {products.map((p) => (
                  <Link key={p.id} href={`/products/${p.id}/dashboard`}>
                    <span
                      className={cn(
                        "flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-all duration-150 truncate",
                        location.startsWith(`/products/${p.id}`)
                          ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                          : "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/60"
                      )}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-sidebar-primary flex-shrink-0" />
                      <span className="truncate">{p.name}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Add new product */}
          <div className="mt-4">
            <Link href="/products/new">
              <span
                className={cn(
                  "flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-all duration-150",
                  "text-sidebar-foreground/40 hover:text-sidebar-foreground/70 hover:bg-sidebar-accent/40"
                )}
              >
                <Plus className="w-3.5 h-3.5" />
                New Product
              </span>
            </Link>
          </div>
        </nav>

        {/* Bottom */}
        <div className="px-5 py-4 border-t border-sidebar-border">
          <div className="text-sidebar-foreground/25 text-[10px]">
            Customer Feedback Intelligence
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Product sub-nav */}
        {productId && (
          <div className="bg-sidebar border-b border-sidebar-border">
            <TopNav productId={productId} />
          </div>
        )}

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">
          <div className="page-enter">{children}</div>
        </main>
      </div>
    </div>
  );
}

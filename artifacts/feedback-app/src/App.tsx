import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import ProductsPage from "@/pages/products/index";
import NewProductPage from "@/pages/products/new";
import DashboardPage from "@/pages/products/dashboard";
import UploadPage from "@/pages/products/upload";
import FeedbackPage from "@/pages/products/feedback";
import ProcessingPage from "@/pages/products/processing";
import EditProductPage from "@/pages/products/edit";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/">
        <Redirect to="/products" />
      </Route>
      <Route path="/products" component={ProductsPage} />
      <Route path="/products/new" component={NewProductPage} />
      <Route path="/products/:id/edit" component={EditProductPage} />
      <Route path="/products/:id">
        {(params) => <Redirect to={`/products/${params.id}/dashboard`} />}
      </Route>
      <Route path="/products/:id/dashboard" component={DashboardPage} />
      <Route path="/products/:id/upload" component={UploadPage} />
      <Route path="/products/:id/processing" component={ProcessingPage} />
      <Route path="/products/:id/feedback" component={FeedbackPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

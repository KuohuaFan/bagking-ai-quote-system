import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/NotFound";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import Home from "./pages/Home";
import Result from "./pages/Result";
import Track from "./pages/Track";
import AdminShell from "./pages/admin/AdminShell";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminPending from "./pages/admin/AdminPending";
import AdminQuotes from "./pages/admin/AdminQuotes";
import AdminCosts from "./pages/admin/AdminCosts";

function Router() {
  return (
    <Switch>
      {/* 客戶端 */}
      <Route path="/" component={Home} />
      <Route path="/result/:quoteNo" component={Result} />
      <Route path="/track" component={Track} />

      {/* 管理員後台 */}
      <Route path="/admin">
        <AdminShell>
          <AdminDashboard />
        </AdminShell>
      </Route>
      <Route path="/admin/pending">
        <AdminShell>
          <AdminPending />
        </AdminShell>
      </Route>
      <Route path="/admin/quotes">
        <AdminShell>
          <AdminQuotes />
        </AdminShell>
      </Route>
      <Route path="/admin/costs">
        <AdminShell>
          <AdminCosts />
        </AdminShell>
      </Route>

      <Route path="/404" component={NotFound} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider defaultTheme="light">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}

export default App;

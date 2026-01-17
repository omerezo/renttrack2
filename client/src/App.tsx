import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import Stores from "@/pages/Stores";
import Expenses from "@/pages/Expenses";
import MonthlyReports from "@/pages/MonthlyReports";
import AnnualReports from "@/pages/AnnualReports";
import Distributions from "@/pages/Distributions";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/">
        {(params) => {
          const { isAuthenticated, isLoading } = useAuth();
          if (isLoading) return null;
          return isAuthenticated ? <Dashboard /> : <Landing />;
        }}
      </Route>
      <Route path="/home" component={Dashboard} />
      <Route path="/stores" component={Stores} />
      <Route path="/expenses" component={Expenses} />
      <Route path="/monthly" component={MonthlyReports} />
      <Route path="/annual" component={AnnualReports} />
      <Route path="/distribution" component={Distributions} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

import { Switch, Route, Redirect } from "wouter";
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
import Payments from "@/pages/Payments";
import Distributions from "@/pages/Distributions";
import UserManagement from "@/pages/UserManagement";
import NotFound from "@/pages/not-found";
import { Loader2 } from "lucide-react";

function Router() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/">
        {isAuthenticated ? <Redirect to="/home" /> : <Landing />}
      </Route>
      <Route path="/home">
        {isAuthenticated ? <Dashboard /> : <Redirect to="/" />}
      </Route>
      <Route path="/stores">
        {isAuthenticated ? <Stores /> : <Redirect to="/" />}
      </Route>
      <Route path="/expenses">
        {isAuthenticated ? <Expenses /> : <Redirect to="/" />}
      </Route>
      <Route path="/monthly">
        {isAuthenticated ? <MonthlyReports /> : <Redirect to="/" />}
      </Route>
      <Route path="/annual">
        {isAuthenticated ? <AnnualReports /> : <Redirect to="/" />}
      </Route>
      <Route path="/payments">
        {isAuthenticated ? <Payments /> : <Redirect to="/" />}
      </Route>
      <Route path="/distribution">
        {isAuthenticated ? <Distributions /> : <Redirect to="/" />}
      </Route>
      <Route path="/users">
        {isAuthenticated ? <UserManagement /> : <Redirect to="/" />}
      </Route>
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

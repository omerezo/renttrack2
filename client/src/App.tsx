import { Switch, Route, useLocation } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { useAuth } from "@/hooks/use-auth";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Stores from "@/pages/Stores";
import Expenses from "@/pages/Expenses";
import MonthlyReports from "@/pages/MonthlyReports";
import AnnualReports from "@/pages/AnnualReports";
import Payments from "@/pages/Payments";
import Distributions from "@/pages/Distributions";
import Ledger from "@/pages/Ledger";
import UserManagement from "@/pages/UserManagement";
import Settings from "@/pages/Settings";
import BankAccounts from "@/pages/BankAccounts";
import NotFound from "@/pages/not-found";
import { Loader2 } from "lucide-react";
import { useEffect } from "react";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/");
    }
  }, [isLoading, isAuthenticated, setLocation]);

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}

function Router() {
  const { isAuthenticated, isLoading } = useAuth();
  const [location, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && isAuthenticated && location === "/") {
      setLocation("/home");
    }
  }, [isLoading, isAuthenticated, location, setLocation]);

  if (isLoading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <Switch>
      <Route path="/" component={Login} />
      <Route path="/home">
        <ProtectedRoute><Dashboard /></ProtectedRoute>
      </Route>
      <Route path="/stores">
        <ProtectedRoute><Stores /></ProtectedRoute>
      </Route>
      <Route path="/expenses">
        <ProtectedRoute><Expenses /></ProtectedRoute>
      </Route>
      <Route path="/monthly">
        <ProtectedRoute><MonthlyReports /></ProtectedRoute>
      </Route>
      <Route path="/annual">
        <ProtectedRoute><AnnualReports /></ProtectedRoute>
      </Route>
      <Route path="/payments">
        <ProtectedRoute><Payments /></ProtectedRoute>
      </Route>
      <Route path="/ledger">
        <ProtectedRoute><Ledger /></ProtectedRoute>
      </Route>
      <Route path="/distribution">
        <ProtectedRoute><Distributions /></ProtectedRoute>
      </Route>
      <Route path="/users">
        <ProtectedRoute><UserManagement /></ProtectedRoute>
      </Route>
      <Route path="/bank-accounts">
        <ProtectedRoute><BankAccounts /></ProtectedRoute>
      </Route>
      <Route path="/settings">
        <ProtectedRoute><Settings /></ProtectedRoute>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;

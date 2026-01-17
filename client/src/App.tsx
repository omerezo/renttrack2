import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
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
      <Route path="/" component={Landing} />
      {/* 
         The Layout component inside these pages handles auth checking.
         Ideally we would have a ProtectedRoute wrapper, but for simplicity
         Layout does the heavy lifting of redirecting or showing content.
         Since Landing is public, we route "/" to it, but inside Landing
         we redirect to /dashboard (which we'll map to /home for authenticated users)
         if logged in.
         
         Actually, let's make "/" the entry point that decides.
         If not logged in -> Landing UI.
         If logged in -> Dashboard UI.
         
         Since Landing page component handles redirect if auth, 
         and Dashboard handles redirect if NOT auth, we can just use 
         Dashboard as the main protected route.
      */}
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

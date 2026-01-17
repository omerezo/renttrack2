import { Button } from "@/components/ui/button";
import { ArrowRight, Building2, TrendingUp, ShieldCheck } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useEffect } from "react";

export default function Landing() {
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      setLocation("/home");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  if (isLoading) return null;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <nav className="border-b border-border/40 backdrop-blur-md fixed w-full z-50 bg-background/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-6 w-6 text-primary" />
            <span className="text-xl font-bold font-display text-foreground">RentTrack</span>
          </div>
          <Button onClick={() => window.location.href = "/api/login"} className="font-medium">
            Member Login
          </Button>
        </div>
      </nav>

      <main className="flex-1 pt-32 pb-16 px-6">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 items-center">
          <div className="space-y-8 animate-in fade-in slide-in-from-left-8 duration-700">
            <h1 className="text-5xl md:text-6xl font-bold font-display leading-[1.1] text-foreground">
              Smart Rent <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-600">
                Collection & Tracking
              </span>
            </h1>
            <p className="text-xl text-muted-foreground leading-relaxed max-w-lg">
              Manage your 31 stores efficiently. Track payments, handle expenses, and automate shareholder distributions in one unified dashboard.
            </p>
            <div className="flex gap-4">
              <Button size="lg" className="h-14 px-8 text-lg rounded-full shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all" onClick={() => window.location.href = "/api/login"}>
                Get Started <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </div>

            <div className="pt-8 grid grid-cols-2 gap-6">
              <div className="flex gap-3">
                <div className="h-10 w-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-primary">
                  <TrendingUp size={20} />
                </div>
                <div>
                  <h4 className="font-semibold text-foreground">Real-time Analytics</h4>
                  <p className="text-sm text-muted-foreground">Live collection insights</p>
                </div>
              </div>
              <div className="flex gap-3">
                <div className="h-10 w-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600">
                  <ShieldCheck size={20} />
                </div>
                <div>
                  <h4 className="font-semibold text-foreground">Secure Records</h4>
                  <p className="text-sm text-muted-foreground">Digital receipts & history</p>
                </div>
              </div>
            </div>
          </div>

          <div className="relative animate-in fade-in zoom-in duration-1000 delay-200">
            <div className="absolute -inset-4 bg-gradient-to-r from-primary to-purple-600 rounded-3xl blur-2xl opacity-20"></div>
            {/* Scenic minimalist dashboard illustration placeholder */}
            <div className="relative rounded-2xl overflow-hidden border border-border shadow-2xl bg-card">
              <img
                src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&h=1000&fit=crop"
                alt="Dashboard Preview"
                className="w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent"></div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

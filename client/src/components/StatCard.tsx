import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: string;
  trendUp?: boolean;
  className?: string;
}

export function StatCard({ title, value, icon, trend, trendUp, className }: StatCardProps) {
  return (
    <div className={cn("bg-card p-6 rounded-2xl border border-border/60 shadow-sm hover:shadow-md transition-all duration-300 group", className)}>
      <div className="flex items-start justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-muted-foreground">{title}</p>
          <h3 className="text-2xl font-bold tracking-tight text-foreground">{value}</h3>
        </div>
        <div className="p-3 bg-primary/5 rounded-xl text-primary group-hover:bg-primary/10 group-hover:scale-110 transition-all duration-300">
          {icon}
        </div>
      </div>
      {trend && (
        <div className="mt-4 flex items-center text-xs font-medium">
          <span className={cn(
            "px-2 py-0.5 rounded-full mr-2",
            trendUp ? "bg-emerald-500/10 text-emerald-600" : "bg-rose-500/10 text-rose-600"
          )}>
            {trend}
          </span>
          <span className="text-muted-foreground/80">vs last month</span>
        </div>
      )}
    </div>
  );
}

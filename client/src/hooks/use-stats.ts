import { useQuery } from "@tanstack/react-query";
import { api } from "@shared/routes";

interface DashboardStatsParams {
  month?: string;
  year?: string;
}

export function useDashboardStats(params?: DashboardStatsParams) {
  const queryParams = new URLSearchParams();
  if (params?.month) queryParams.set("month", params.month);
  if (params?.year) queryParams.set("year", params.year);
  
  const url = queryParams.toString() 
    ? `${api.stats.dashboard.path}?${queryParams.toString()}`
    : api.stats.dashboard.path;
    
  return useQuery({
    queryKey: [api.stats.dashboard.path, params?.month, params?.year],
    queryFn: async () => {
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch dashboard stats");
      return api.stats.dashboard.responses[200].parse(await res.json());
    },
  });
}

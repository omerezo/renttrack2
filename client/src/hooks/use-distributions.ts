import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { type InsertDistribution } from "@shared/schema";

export function useDistributions() {
  return useQuery({
    queryKey: [api.distributions.list.path],
    queryFn: async () => {
      const res = await fetch(api.distributions.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch distributions");
      return api.distributions.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateDistribution() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertDistribution) => {
      const res = await fetch(api.distributions.create.path, {
        method: api.distributions.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create distribution");
      return api.distributions.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.distributions.list.path] }),
  });
}

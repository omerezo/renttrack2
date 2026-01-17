import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { type InsertShareholder } from "@shared/schema";

export function useShareholders() {
  return useQuery({
    queryKey: [api.shareholders.list.path],
    queryFn: async () => {
      const res = await fetch(api.shareholders.list.path, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch shareholders");
      return api.shareholders.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreateShareholder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertShareholder) => {
      const res = await fetch(api.shareholders.create.path, {
        method: api.shareholders.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create shareholder");
      return api.shareholders.create.responses[201].parse(await res.json());
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [api.shareholders.list.path] }),
  });
}

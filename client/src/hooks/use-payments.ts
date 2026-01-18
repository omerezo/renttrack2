import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { type InsertPayment } from "@shared/schema";

interface PaymentFilters {
  month?: string;
  year?: string;
  storeId?: string;
}

export function usePayments(filters?: PaymentFilters) {
  const queryString = filters
    ? "?" + new URLSearchParams(filters as Record<string, string>).toString()
    : "";

  return useQuery({
    queryKey: [api.payments.list.path, filters],
    queryFn: async () => {
      const res = await fetch(api.payments.list.path + queryString, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch payments");
      return api.payments.list.responses[200].parse(await res.json());
    },
  });
}

export function useCreatePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (data: InsertPayment) => {
      const res = await fetch(api.payments.create.path, {
        method: api.payments.create.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to create payment");
      return api.payments.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.payments.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.stats.dashboard.path] });
      queryClient.invalidateQueries({ queryKey: [api.expenses.list.path] });
    },
  });
}

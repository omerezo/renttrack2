import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertPaymentSchema, type InsertPayment } from "@shared/schema";
import { useCreatePayment } from "@/hooks/use-payments";
import { useStores } from "@/hooks/use-stores";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, UploadCloud } from "lucide-react";
import { ObjectUploader } from "@/components/ObjectUploader";
import { useState } from "react";
import { useTranslation } from "react-i18next";

export function PaymentForm({ onSuccess }: { onSuccess?: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useCreatePayment();
  const { data: stores } = useStores();
  const { user } = useAuth();
  const { toast } = useToast();
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const form = useForm<InsertPayment>({
    resolver: zodResolver(insertPaymentSchema),
    defaultValues: {
      amount: "",
      month: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleString('en-US', { month: 'long' }),
      year: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).getFullYear(),
      paymentMethod: "Cash",
      collectorId: user?.id || "",
      remarks: "",
    },
  });

  function onSubmit(data: InsertPayment) {
    if (!user?.id) return;
    
    mutate({
      ...data,
      amount: data.amount.toString(), 
      collectorId: user.id,
      receiptUrl: receiptUrl,
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Payment recorded successfully" });
        onSuccess?.();
      },
      onError: (err) => {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">{t("record_payment")}</h2>
        <p className="text-sm text-muted-foreground">{t("dashboard_desc")}</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <FormField
            control={form.control}
            name="storeId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("stores")}</FormLabel>
                <Select 
                  onValueChange={(val) => field.onChange(parseInt(val))} 
                  defaultValue={field.value?.toString()}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t("select_store")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {stores?.filter(s => s.isActive).map((store) => (
                      <SelectItem key={store.id} value={store.id.toString()}>
                        {store.storeId} - {store.tenantName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="month"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("month")}</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder={t("month")} /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {months.map(m => (
                        <SelectItem key={m} value={m}>{t(m.toLowerCase())}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="year"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("year")}</FormLabel>
                  <Input type="number" {...field} onChange={e => field.onChange(parseInt(e.target.value))} />
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("amount")}</FormLabel>
                  <FormControl>
                    <Input placeholder="0.00" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("payment_method")}</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger><SelectValue placeholder={t("payment_method")} /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="Cash">{t("cash")}</SelectItem>
                      <SelectItem value="Bank Transfer">{t("bank_transfer")}</SelectItem>
                      <SelectItem value="Check">{t("cheque")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          
          <div className="space-y-2">
            <FormLabel>{t("receipt_image")}</FormLabel>
            <ObjectUploader
              maxNumberOfFiles={1}
              onGetUploadParameters={async (file) => {
                const res = await fetch("/api/uploads/request-url", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: file.name,
                    size: file.size,
                    contentType: file.type,
                  }),
                });
                const { uploadURL, objectPath } = await res.json();
                setReceiptUrl(objectPath);
                return {
                  method: "PUT",
                  url: uploadURL,
                  headers: { "Content-Type": file.type },
                };
              }}
              buttonClassName="w-full bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border"
            >
              <div className="flex items-center justify-center gap-2">
                <UploadCloud size={16} />
                {receiptUrl ? t("receipt_image") : t("receipt_image")}
              </div>
            </ObjectUploader>
          </div>

          <FormField
            control={form.control}
            name="remarks"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("remarks")}</FormLabel>
                <FormControl>
                  <Input {...field} value={field.value || ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : t("save_payment")}
          </Button>
        </form>
      </Form>
    </div>
  );
}

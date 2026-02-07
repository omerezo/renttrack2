import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertPaymentSchema, type InsertPayment } from "@shared/schema";
import { useCreatePayment, usePayments } from "@/hooks/use-payments";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, UploadCloud, AlertTriangle } from "lucide-react";
import { ObjectUploader } from "@/components/ObjectUploader";
import { useState, useCallback } from "react";
import { useTranslation } from "react-i18next";

export function PaymentForm({ onSuccess }: { onSuccess?: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useCreatePayment();
  const { data: stores } = useStores();
  const { data: payments } = usePayments();
  const { user } = useAuth();
  const { toast } = useToast();
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [showDuplicateDialog, setShowDuplicateDialog] = useState(false);
  const [pendingSubmitData, setPendingSubmitData] = useState<InsertPayment | null>(null);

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

  const submitPayment = useCallback((data: InsertPayment) => {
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
  }, [user, mutate, receiptUrl, toast, onSuccess]);

  function onSubmit(data: InsertPayment) {
    if (!user?.id) return;

    const existingPayment = payments?.find(
      (p) => p.storeId === data.storeId && p.month === data.month && p.year === data.year
    );

    if (existingPayment) {
      setPendingSubmitData(data);
      setShowDuplicateDialog(true);
    } else {
      submitPayment(data);
    }
  }

  function handleConfirmDuplicate() {
    if (pendingSubmitData) {
      submitPayment(pendingSubmitData);
    }
    setShowDuplicateDialog(false);
    setPendingSubmitData(null);
  }

  function handleCancelDuplicate() {
    setShowDuplicateDialog(false);
    setPendingSubmitData(null);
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
                    <SelectTrigger data-testid="select-store">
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
                      <SelectTrigger data-testid="select-month"><SelectValue placeholder={t("month")} /></SelectTrigger>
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
                  <Input type="number" data-testid="input-year" {...field} onChange={e => field.onChange(parseInt(e.target.value))} />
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
                    <Input placeholder="0.00" data-testid="input-amount" {...field} />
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
                      <SelectTrigger data-testid="select-payment-method"><SelectValue placeholder={t("payment_method")} /></SelectTrigger>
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
                  <Input data-testid="input-remarks" {...field} value={field.value || ""} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" className="w-full" data-testid="button-submit-payment" disabled={isPending}>
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : t("save_payment")}
          </Button>
        </form>
      </Form>

      <Dialog open={showDuplicateDialog} onOpenChange={setShowDuplicateDialog}>
        <DialogContent className="sm:max-w-md" data-testid="dialog-duplicate-payment">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {t("duplicate_payment_title")}
            </DialogTitle>
            <DialogDescription>
              {pendingSubmitData && t("duplicate_payment_message", {
                month: t(pendingSubmitData.month.toLowerCase()),
                year: pendingSubmitData.year
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex gap-2 sm:gap-0">
            <Button variant="outline" onClick={handleCancelDuplicate} data-testid="button-cancel-duplicate">
              {t("cancel")}
            </Button>
            <Button variant="default" onClick={handleConfirmDuplicate} data-testid="button-confirm-duplicate">
              {t("proceed")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

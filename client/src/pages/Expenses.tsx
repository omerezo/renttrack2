import { Layout } from "@/components/Layout";
import { useExpenses, useCreateExpense, useUpdateExpense, useDeleteExpense } from "@/hooks/use-expenses";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertExpenseSchema, type InsertExpense } from "@shared/schema";
import { Loader2, Plus, Trash2, Wallet, Printer, Pencil } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useState, useMemo } from "react";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { z } from "zod";
import waqfLogo from "@assets/Logo_Elobied_Waqf2_1768848328353.png";

export default function Expenses() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const { data: expenses, isLoading } = useExpenses();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<string>("general");

  const queryClient = useQueryClient();

  const { data: customWallets, isLoading: isLoadingWallets } = useQuery({
    queryKey: ["/api/wallets"],
    staleTime: 0,
  });

  const [editingWallet, setEditingWallet] = useState<{ id: number; name: string } | null>(null);
  const [deletingWallet, setDeletingWallet] = useState<{ id: number; name: string } | null>(null);
  const [editingExpense, setEditingExpense] = useState<any>(null);

  const createWalletMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/wallets", { name, isCustom: true });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
    }
  });

  const updateWalletMutation = useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const res = await apiRequest("PUT", `/api/wallets/${id}`, { name });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      toast({ title: t("success"), description: t("wallet_updated") });
      setEditingWallet(null);
    },
  });

  const deleteWalletMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/wallets/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
      toast({ title: t("success"), description: t("wallet_deleted") });
      setDeletingWallet(null);
      setSelectedWallet("general");
    },
  });

  const wallets = useMemo(() => {
    const base: { id: string; name: string; percentage?: number; dbId?: number; isCustom?: boolean }[] = [
      { id: "general", name: t("general_wallet") },
      { id: "رعاية الوقف", name: "رعاية الوقف", percentage: 5 },
      { id: "وقف مسجد الأبيض", name: "وقف مسجد الأبيض", percentage: 14.8259375 },
      { id: "وقف المسجد الإسلامي", name: "وقف المسجد الإسلامي", percentage: 19.76791667 }
    ];
    const custom = (Array.isArray(customWallets) ? customWallets : []).map((w: any) => ({
      id: w.name as string,
      name: w.name as string,
      percentage: undefined as number | undefined,
      dbId: w.id as number,
      isCustom: true,
    }));
    return [...base, ...custom];
  }, [t, customWallets]);

  const currentWallet = wallets.find(w => w.id === selectedWallet);
  const isWaqfWallet = selectedWallet === "رعاية الوقف" || selectedWallet === "وقف مسجد الأبيض" || selectedWallet === "وقف المسجد الإسلامي";

  const filteredExpenses = useMemo(() => {
    return expenses?.filter(e => {
      const walletTypeMatch = (e as any).walletType === selectedWallet;
      if (!walletTypeMatch) return false;
      
      return true;
    }) || [];
  }, [expenses, selectedWallet]);

  const totalAllocated = filteredExpenses.reduce((sum, e) => sum + (e.status === 'allocated' ? Number(e.amount) : 0), 0);
  const totalConsumed = filteredExpenses.reduce((sum, e) => sum + (e.status === 'consumed' ? Number(e.amount) : 0), 0);
  const balance = totalAllocated - totalConsumed;

  const handlePrintTransactionReceipt = (expense: any) => {
    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    
    const isDist = expense.description.includes("distribution_for");
    const desc = isDist ? 
      `${t("distribution_for")} ${t(expense.walletType === "رعاية الوقف" ? "waqf_care" : expense.walletType === "وقف المسجد الإسلامي" ? "islamic_mosque_waqf" : "elobied_mosque_waqf")} ${t("month_of")} ${t(expense.month?.toLowerCase() || "")} ${expense.year}` : 
      expense.description;
    
    const walletName = wallets.find(w => w.id === expense.walletType)?.name || expense.walletType;
    const transactionType = expense.status === 'allocated' ? t("topup") : t("expense");

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("wallet_receipt")}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&display=swap');
            body { 
              font-family: ${isArabic ? "'Cairo', sans-serif" : "sans-serif"}; 
              padding: 40px; 
              direction: ${isArabic ? 'rtl' : 'ltr'}; 
              text-align: ${isArabic ? 'right' : 'left'};
              max-width: 600px;
              margin: 0 auto;
              border: 2px solid #333;
            }
            .header { text-align: center; border-bottom: 2px solid #333; margin-bottom: 30px; padding-bottom: 20px; }
            .receipt-row { display: flex; justify-content: space-between; margin-bottom: 15px; border-bottom: 1px dashed #ccc; padding-bottom: 5px; }
            .label { font-weight: bold; }
            .footer { margin-top: 50px; display: flex; justify-content: space-between; }
            .sig-box { border-top: 1px solid #333; width: 200px; text-align: center; padding-top: 10px; }
            .amount-container { 
              margin: 20px 0; 
              background: ${expense.status === 'allocated' ? '#d1fae5' : '#fee2e2'}; 
              padding: 15px;
              display: flex;
              justify-content: center;
              align-items: center;
              gap: 20px;
              font-size: 1.5em;
              font-weight: bold;
              color: ${expense.status === 'allocated' ? '#059669' : '#dc2626'};
            }
          </style>
        </head>
        <body>
          <div class="header">
            <img src="${waqfLogo}" alt="Logo" style="height: 60px; margin: 0 auto 10px auto; display: block;" />
            <h1>${t("app_title")}</h1>
            <h2>${t("wallet_receipt")}</h2>
          </div>
          <div class="receipt-row">
            <span class="label">${t("receipt_no")}:</span>
            <span>#WLT-${expense.id}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("date")}:</span>
            <span>${format(new Date(expense.createdAt!), 'dd/MM/yyyy')}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("wallet")}:</span>
            <span>${walletName}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("transaction_type")}:</span>
            <span>${transactionType}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("description")}:</span>
            <span>${desc}</span>
          </div>
          <div class="amount-container">
            <span>${t("amount")}:</span>
            <span>${expense.status === 'allocated' ? '+' : '-'}${Number(expense.amount).toLocaleString()}</span>
          </div>
          <div class="footer">
            <div class="sig-box">${t("collector_signature")}</div>
          </div>
          <p style="text-align: center; font-size: 0.8em; color: #666; margin-top: 40px;">${t("printed_on")}: ${timestamp}</p>
        </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
  };

  const handlePrintStatement = () => {
    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("statement_for")} ${currentWallet?.name}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&display=swap');
            body { font-family: ${isArabic ? "'Cairo', sans-serif" : "sans-serif"}; padding: 40px; direction: ${isArabic ? 'rtl' : 'ltr'}; text-align: ${isArabic ? 'right' : 'left'}; max-width: 800px; margin: 0 auto; }
            .header { text-align: center; border-bottom: 2px solid #333; margin-bottom: 30px; padding-bottom: 20px; }
            .info { display: flex; justify-content: space-between; margin-bottom: 20px; font-weight: bold; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #eee; padding: 12px; text-align: ${isArabic ? 'right' : 'left'}; }
            th { background-color: #f9f9f9; }
            .amount-pos { color: #059669; font-weight: bold; }
            .amount-neg { color: #e11d48; font-weight: bold; }
            .total { margin-top: 30px; font-size: 1.2em; text-align: ${isArabic ? 'left' : 'right'}; font-weight: bold; border-top: 2px solid #333; padding-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header"><img src="${waqfLogo}" alt="Logo" style="height: 60px; margin: 0 auto 10px auto; display: block;" /><h1>${t("app_title")}</h1><h2>${t("statement_for")} ${currentWallet?.name}</h2></div>
          <div class="info"><span>${t("date")}: ${format(new Date(), 'dd/MM/yyyy')}</span></div>
          <table>
            <thead>
              <tr><th>${t("date")}</th><th>${t("description")}</th><th>${t("type")}</th><th>${t("amount")}</th></tr>
            </thead>
            <tbody>
              ${filteredExpenses.map(e => {
                const isDist = e.description.includes("distribution_for");
                const desc = isDist ? 
                  `${t("distribution_for")} ${t(e.walletType === "رعاية الوقف" ? "waqf_care" : e.walletType === "وقف المسجد الإسلامي" ? "islamic_mosque_waqf" : "elobied_mosque_waqf")} ${t("month_of")} ${t(e.month?.toLowerCase() || "")} ${e.year}` : 
                  e.description;
                return `
                <tr>
                  <td>${format(new Date(e.createdAt!), 'dd/MM/yyyy')}</td>
                  <td>${desc}</td>
                  <td>${e.status === 'allocated' ? t("topup") : t("expense")}</td>
                  <td class="${e.status === 'allocated' ? 'amount-pos' : 'amount-neg'}">${e.status === 'allocated' ? '+' : '-'}${Number(e.amount).toLocaleString()}</td>
                </tr>
              `}).join('')}
            </tbody>
          </table>
          <div class="total">${t("available_balance")}: ${balance.toLocaleString()}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
  };

  return (
    <Layout>
      <div className="space-y-8">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-3xl font-bold font-display text-foreground">{t("wallets")}</h1>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={handlePrintStatement} data-testid="button-print-statement"><Printer className="h-4 w-4" /> {t("print_statement")}</Button>
              <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogTrigger asChild><Button data-testid="button-add-record"><Plus className="h-4 w-4" /> {t("add_record")}</Button></DialogTrigger>
                <DialogContent><ExpenseForm onSuccess={() => setIsAddOpen(false)} defaultWallet={selectedWallet} currentBalance={balance} customWallets={Array.isArray(customWallets) ? customWallets : []} /></DialogContent>
              </Dialog>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedWallet} onValueChange={setSelectedWallet} data-testid="select-wallet">
              <SelectTrigger className="w-full sm:w-[280px] font-arabic" data-testid="select-wallet-trigger">
                <SelectValue placeholder={t("select_wallet")} />
              </SelectTrigger>
              <SelectContent>
                {wallets.map(w => (
                  <SelectItem key={w.id} value={w.id} className="font-arabic" data-testid={`select-wallet-${w.id}`}>
                    {w.name}{w.percentage !== undefined ? ` (${w.percentage}%)` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {isLoadingWallets && <Loader2 className="h-4 w-4 animate-spin" data-testid="loader-wallets" />}
            {currentWallet?.isCustom && currentWallet?.dbId && (
              <>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setEditingWallet({ id: currentWallet.dbId!, name: currentWallet.name })}
                  data-testid={`button-edit-wallet-${currentWallet.dbId}`}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setDeletingWallet({ id: currentWallet.dbId!, name: currentWallet.name })}
                  data-testid={`button-delete-wallet-${currentWallet.dbId}`}
                >
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </>
            )}
            <Button variant="outline" size="sm" onClick={() => setIsWalletOpen(true)} className="border-dashed border-2" data-testid="button-add-wallet"><Plus className="h-4 w-4" /> {t("add_wallet")}</Button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <Card className="bg-primary text-primary-foreground border-none shadow-lg shadow-primary/25 overflow-hidden">
            <CardContent className="pt-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-white/10 rounded-xl shrink-0"><Wallet size={24} /></div>
                <div className="min-w-0">
                  <p className="text-sm opacity-80 font-medium truncate">{t("available_balance")}</p>
                  <h3 className="text-2xl lg:text-3xl font-bold tracking-tight truncate">{balance.toLocaleString()}</h3>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground truncate">{t("total_allocated")}</CardTitle></CardHeader>
            <CardContent><div className="text-xl lg:text-2xl font-bold text-emerald-600 truncate">+{totalAllocated.toLocaleString()}</div></CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-muted-foreground truncate">{t("total_consumed")}</CardTitle></CardHeader>
            <CardContent><div className="text-xl lg:text-2xl font-bold text-rose-600 truncate">-{totalConsumed.toLocaleString()}</div></CardContent>
          </Card>
        </div>

        <div className="bg-card rounded-xl border border-border shadow-sm">
          <div className="p-6 border-b border-border"><h3 className="font-semibold text-lg">{t("transaction_history")} - {currentWallet?.name}</h3></div>
          <div className="divide-y divide-border">
            {isLoading ? <div className="p-6 text-center">{t("loading")}</div> : 
             (filteredExpenses.length === 0) ? <div className="p-6 text-center text-muted-foreground">{t("no_records")}</div> :
             <>
               {filteredExpenses.map((expense) => (
                 <div key={expense.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                   <div className="flex items-center gap-4">
                     <div className={`h-10 w-10 rounded-full flex items-center justify-center ${expense.status === 'allocated' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                       {expense.status === 'allocated' ? <Plus size={18} /> : <Wallet size={18} />}
                     </div>
                     <div className="flex-1 min-w-0">
                       <div className="font-medium font-arabic text-foreground flex items-center gap-1 justify-start">
                         {expense.description.includes("distribution_for") ? (
                           <>
                             <span className="whitespace-nowrap">{t("distribution_for")}</span>
                             <span className="whitespace-nowrap">{t(expense.walletType === "رعاية الوقف" ? "waqf_care" : 
                               expense.walletType === "وقف المسجد الإسلامي" ? "islamic_mosque_waqf" : 
                               "elobied_mosque_waqf")}</span>
                             <span className="whitespace-nowrap">{t("month_of")}</span>
                             <span className="whitespace-nowrap">{t((expense.month || "").toLowerCase())}</span>
                             <span>{expense.year}</span>
                           </>
                         ) : (
                           expense.description
                         )}
                       </div>
                       <p className="text-xs text-muted-foreground">{format(new Date(expense.createdAt!), 'MMM d, yyyy')}</p>
                     </div>
                   </div>
                   <div className="flex items-center gap-2">
                     <span className={`font-bold ${expense.status === 'allocated' ? 'text-emerald-600' : 'text-rose-600'}`}>{expense.status === 'allocated' ? '+' : '-'}{Number(expense.amount).toLocaleString()}</span>
                     <Button variant="ghost" size="icon" onClick={() => handlePrintTransactionReceipt(expense)} data-testid={`button-print-wallet-${expense.id}`}>
                       <Printer size={16} />
                     </Button>
                     {!expense.description.includes("distribution_for") && (
                       <Button variant="ghost" size="icon" onClick={() => setEditingExpense(expense)} data-testid={`button-edit-expense-${expense.id}`}>
                         <Pencil size={16} />
                       </Button>
                     )}
                     {expense.walletType === "general" || !isWaqfWallet ? (
                       <DeleteExpenseButton id={expense.id} />
                     ) : (
                       expense.status !== "allocated" && <DeleteExpenseButton id={expense.id} />
                     )}
                   </div>
                 </div>
               ))}
             </>
            }
          </div>
        </div>

        <Dialog open={isWalletOpen} onOpenChange={setIsWalletOpen}>
          <DialogContent>
            <div className="space-y-4">
              <h2 className="text-xl font-bold">{t("add_wallet")}</h2>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("wallet_name")}</label>
                <Input id="new-wallet-name" className="font-arabic" />
              </div>
              <Button className="w-full" onClick={() => {
                const name = (document.getElementById('new-wallet-name') as HTMLInputElement).value;
                if(name) createWalletMutation.mutate(name, { onSuccess: () => { setIsWalletOpen(false); queryClient.invalidateQueries({ queryKey: ["/api/wallets"] }); } });
              }} disabled={createWalletMutation.isPending} data-testid="button-create-wallet">{t("create_wallet")}</Button>
            </div>
          </DialogContent>
        </Dialog>

        {editingWallet && (
          <EditWalletDialog
            wallet={editingWallet}
            onClose={() => setEditingWallet(null)}
            onSave={(name) => updateWalletMutation.mutate({ id: editingWallet.id, name })}
            isPending={updateWalletMutation.isPending}
            t={t}
          />
        )}

        {editingExpense && (
          <EditExpenseDialog
            expense={editingExpense}
            onClose={() => setEditingExpense(null)}
            t={t}
          />
        )}

        <Dialog open={!!deletingWallet} onOpenChange={() => setDeletingWallet(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("delete_wallet")}</DialogTitle>
              <DialogDescription>{t("confirm_delete_wallet")}</DialogDescription>
            </DialogHeader>
            <p className="font-medium font-arabic">{deletingWallet?.name}</p>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setDeletingWallet(null)} data-testid="button-cancel-delete-wallet">
                {t("cancel")}
              </Button>
              <Button variant="destructive" onClick={() => {
                if (deletingWallet) deleteWalletMutation.mutate(deletingWallet.id);
              }} disabled={deleteWalletMutation.isPending} data-testid="button-confirm-delete-wallet">
                {deleteWalletMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                {t("delete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

function EditWalletDialog({
  wallet,
  onClose,
  onSave,
  isPending,
  t,
}: {
  wallet: { id: number; name: string };
  onClose: () => void;
  onSave: (name: string) => void;
  isPending: boolean;
  t: (key: string) => string;
}) {
  const [name, setName] = useState(wallet.name);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("edit_wallet")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("wallet_name")}</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="font-arabic"
              data-testid="input-edit-wallet-name"
            />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => {
            if (name.trim()) onSave(name.trim());
          }} disabled={isPending || !name.trim()} data-testid="button-save-wallet">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function ExpenseForm({ onSuccess, defaultWallet, currentBalance, customWallets }: { onSuccess: () => void, defaultWallet: string, currentBalance: number, customWallets: any[] }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useCreateExpense();
  const { user } = useAuth();
  const { toast } = useToast();
  const isWaqfWallet = defaultWallet === "رعاية الوقف" || defaultWallet === "وقف مسجد الأبيض" || defaultWallet === "وقف المسجد الإسلامي";

  const form = useForm<InsertExpense & { walletType: string }>({
    resolver: zodResolver(insertExpenseSchema.extend({ walletType: z.string() })),
    defaultValues: { userId: user?.id || "", amount: "", description: "", status: "consumed", walletType: defaultWallet, month: new Date().toLocaleString('en-US', { month: 'long' }), year: new Date().getFullYear() },
  });

  const onSubmit = (data: any) => {
    if(!user?.id) return;
    const amount = Number(data.amount);
    if (isWaqfWallet && data.status === 'allocated') {
      toast({ title: t("error"), description: "Waqf wallets are auto-funded", variant: "destructive" });
      return;
    }
    if (data.status === 'consumed' && amount > currentBalance) {
      toast({ title: t("error"), description: t("insufficient_balance"), variant: "destructive" });
      return;
    }
    mutate({ ...data, userId: user.id, amount: data.amount.toString() }, { onSuccess: () => { toast({ title: t("success"), description: t("record_saved") }); onSuccess(); } });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField control={form.control} name="walletType" render={({ field }) => (
          <FormItem><FormLabel>{t("wallet")}</FormLabel>
            <FormControl>
              <select {...field} disabled={isWaqfWallet} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-arabic">
                <option value="general">{t("general_wallet")}</option>
                <option value="رعاية الوقف">رعاية الوقف</option>
                <option value="وقف مسجد الأبيض">وقف مسجد الأبيض</option>
                <option value="وقف المسجد الإسلامي">وقف المسجد الإسلامي</option>
                {Array.isArray(customWallets) && customWallets.map(w => (
                  <option key={w.id} value={w.name}>{w.name}</option>
                ))}
              </select>
            </FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem><FormLabel>{t("description")}</FormLabel>
            <FormControl><Input {...field} className="font-arabic" /></FormControl><FormMessage /></FormItem>
        )} />
        <div className="grid grid-cols-2 gap-4">
          <FormField control={form.control} name="amount" render={({ field }) => (
            <FormItem><FormLabel>{t("amount")}</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
          )} />
          <FormField control={form.control} name="status" render={({ field }) => (
            <FormItem><FormLabel>{t("type")}</FormLabel>
              <FormControl>
                <select {...field} disabled={isWaqfWallet} value={isWaqfWallet ? "consumed" : field.value || ""} className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm">
                  <option value="consumed">{t("expense")}</option>
                  {!isWaqfWallet && <option value="allocated">{t("topup")}</option>}
                </select>
              </FormControl><FormMessage /></FormItem>
          )} />
        </div>
        <Button type="submit" className="w-full" disabled={isPending}>{isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {t("save_record")}</Button>
      </form>
    </Form>
  );
}

function EditExpenseDialog({ expense, onClose, t }: { expense: any; onClose: () => void; t: (key: string) => string }) {
  const { mutate, isPending } = useUpdateExpense();
  const { toast } = useToast();
  const [description, setDescription] = useState(expense.description);
  const [amount, setAmount] = useState(String(Number(expense.amount)));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() || !amount) return;
    mutate(
      { id: expense.id, data: { description: description.trim(), amount } },
      {
        onSuccess: () => {
          toast({ title: t("success"), description: t("transaction_updated") });
          onClose();
        },
        onError: () => {
          toast({ title: t("error"), description: t("update_failed"), variant: "destructive" });
        },
      }
    );
  };

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("edit_transaction")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("description")}</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="font-arabic"
              required
              data-testid="input-edit-expense-description"
            />
          </div>
          <div className="space-y-2">
            <label className="text-sm font-medium">{t("amount")}</label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              data-testid="input-edit-expense-amount"
            />
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" type="button" onClick={onClose} data-testid="button-cancel-edit-expense">
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={isPending} data-testid="button-save-edit-expense">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeleteExpenseButton({ id }: { id: number }) {
  const { mutate, isPending } = useDeleteExpense();
  return (
    <Button variant="ghost" size="icon" disabled={isPending} onClick={() => mutate(id)} data-testid={`button-delete-expense-${id}`}><Trash2 size={16} /></Button>
  );
}

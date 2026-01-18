import { Layout } from "@/components/Layout";
import { useExpenses, useCreateExpense, useDeleteExpense } from "@/hooks/use-expenses";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertExpenseSchema, type InsertExpense } from "@shared/schema";
import { Loader2, Plus, Trash2, Wallet, Printer } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState, useMemo } from "react";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { z } from "zod";
import { useDashboardStats } from "@/hooks/use-stats";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function Expenses() {
  const { t, i18n } = useTranslation();
  const { data: expenses, isLoading } = useExpenses();
  const { data: stats } = useDashboardStats();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isWalletOpen, setIsWalletOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<string>("general");
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toLocaleString('en-US', { month: 'long' }));
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  const { data: monthStats } = useQuery<any>({
    queryKey: ["/api/stats", { month: selectedMonth, year: selectedYear }],
    queryFn: async () => {
      const res = await apiRequest("GET", `/api/stats?month=${selectedMonth}&year=${selectedYear}`);
      return res.json();
    }
  });

  const queryClient = useQueryClient();

  const { data: customWallets } = useQuery({
    queryKey: ["/api/wallets"],
    initialData: []
  });

  const createWalletMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest("POST", "/api/wallets", { name, isCustom: true });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/wallets"] });
    }
  });

  const wallets = useMemo(() => {
    const base: { id: string; name: string; percentage?: number }[] = [
      { id: "general", name: t("general_wallet") },
      { id: "رعاية الوقف", name: "رعاية الوقف", percentage: 5 },
      { id: "وقف مسجد الأبيض", name: "وقف مسجد الأبيض", percentage: 14.8259375 },
      { id: "وقف المسجد الإسلامي", name: "وقف المسجد الإسلامي", percentage: 19.76791667 }
    ];
    const custom = (Array.isArray(customWallets) ? customWallets : []).map((w: any) => ({ id: w.name as string, name: w.name as string, percentage: undefined as number | undefined }));
    return [...base, ...custom];
  }, [t, customWallets]);

  const currentWallet = wallets.find(w => w.id === selectedWallet);
  const isWaqfWallet = selectedWallet === "رعاية الوقف" || selectedWallet === "وقف مسجد الأبيض" || selectedWallet === "وقف المسجد الإسلامي";

  const filteredExpenses = expenses?.filter(e => {
    const matchesWallet = (e as any).walletType === selectedWallet;
    if (!matchesWallet) return false;
    
    // For non-waqf wallets, show all history or filter by month? 
    // Usually expense wallets are continuous, but waqf is monthly.
    // Let's filter by month for all to be consistent if user is selecting a month.
    const date = new Date(e.createdAt!);
    const monthName = date.toLocaleString('en-US', { month: 'long' });
    return monthName === selectedMonth && date.getFullYear() === selectedYear;
  }) || [];

  const autoAllocation = useMemo(() => {
    if (!isWaqfWallet || !currentWallet?.percentage || !monthStats?.totalCollectedThisMonth) return 0;
    return monthStats.totalCollectedThisMonth * (currentWallet.percentage / 100);
  }, [isWaqfWallet, currentWallet, monthStats]);

  const totalAllocated = filteredExpenses.reduce((sum, e) => sum + (e.status === 'allocated' ? Number(e.amount) : 0), 0) + autoAllocation;
  const totalConsumed = filteredExpenses.reduce((sum, e) => sum + (e.status === 'consumed' ? Number(e.amount) : 0), 0);
  const balance = totalAllocated - totalConsumed;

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
          <div class="header"><h1>${t("app_title")}</h1><h2>${t("statement_for")} ${currentWallet?.name}</h2></div>
          <div class="info"><span>${t("date")}: ${format(new Date(), 'dd/MM/yyyy')}</span></div>
          <table>
            <thead>
              <tr><th>${t("date")}</th><th>${t("description")}</th><th>${t("type")}</th><th>${t("amount")}</th></tr>
            </thead>
            <tbody>
              ${isWaqfWallet ? `<tr><td>${format(new Date(), 'dd/MM/yyyy')}</td><td>Real-time Distribution</td><td>${t("topup")}</td><td class="amount-pos">${autoAllocation.toLocaleString()}</td></tr>` : ''}
              ${filteredExpenses.map(e => `
                <tr>
                  <td>${format(new Date(e.createdAt!), 'dd/MM/yyyy')}</td>
                  <td>${e.description}</td>
                  <td>${e.status === 'allocated' ? t("topup") : t("expense")}</td>
                  <td class="${e.status === 'allocated' ? 'amount-pos' : 'amount-neg'}">${e.status === 'allocated' ? '+' : '-'}${Number(e.amount).toLocaleString()}</td>
                </tr>
              `).join('')}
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
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("expense_wallet")}</h1>
            <div className="flex flex-wrap gap-2 mt-4">
              <div className="flex items-center gap-2 bg-muted/50 p-1 rounded-lg">
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="w-[140px] h-8 font-arabic bg-transparent border-none shadow-none"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {["January","February","March","April","May","June","July","August","September","October","November","December"].map(m => (
                      <SelectItem key={m} value={m} className="font-arabic">{t(m.toLowerCase())}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input 
                  type="number" 
                  value={selectedYear} 
                  onChange={e => setSelectedYear(parseInt(e.target.value))} 
                  className="w-20 h-8 bg-transparent border-none shadow-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-2">
              {wallets.map(w => (
                <Button 
                  key={w.id}
                  variant={selectedWallet === w.id ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedWallet(w.id)}
                  className="font-arabic"
                >
                  {w.name}
                </Button>
              ))}
              <Button variant="ghost" size="sm" onClick={() => setIsWalletOpen(true)} className="border-dashed border-2"><Plus className="h-4 w-4 mr-1" /> {t("add_wallet")}</Button>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="lg" onClick={handlePrintStatement}><Printer className="mr-2 h-4 w-4" /> {t("print_statement")}</Button>
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
              <DialogTrigger asChild><Button size="lg"><Plus className="mr-2 h-4 w-4" /> {t("add_record")}</Button></DialogTrigger>
              <DialogContent><ExpenseForm onSuccess={() => setIsAddOpen(false)} defaultWallet={selectedWallet} currentBalance={balance} customWallets={customWallets} /></DialogContent>
            </Dialog>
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
             (filteredExpenses.length === 0 && !isWaqfWallet) ? <div className="p-6 text-center text-muted-foreground">{t("no_records")}</div> :
             <>
               {isWaqfWallet && autoAllocation > 0 && (
                 <div className="p-4 flex items-center justify-between bg-muted/20">
                   <div className="flex items-center gap-4">
                     <div className="h-10 w-10 rounded-full flex items-center justify-center bg-emerald-100 text-emerald-600"><Plus size={18} /></div>
                     <div><p className="font-medium font-arabic">{t("current_month_distribution")}</p><p className="text-xs text-muted-foreground">Real-time update</p></div>
                   </div>
                   <span className="font-bold text-emerald-600">+{autoAllocation.toLocaleString()}</span>
                 </div>
               )}
               {filteredExpenses.map((expense) => (
                 <div key={expense.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                   <div className="flex items-center gap-4">
                     <div className={`h-10 w-10 rounded-full flex items-center justify-center ${expense.status === 'allocated' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                       {expense.status === 'allocated' ? <Plus size={18} /> : <Wallet size={18} />}
                     </div>
                     <div><p className="font-medium font-arabic">{expense.description}</p><p className="text-xs text-muted-foreground">{format(new Date(expense.createdAt!), 'MMM d, yyyy')}</p></div>
                   </div>
                   <div className="flex items-center gap-4">
                     <span className={`font-bold ${expense.status === 'allocated' ? 'text-emerald-600' : 'text-rose-600'}`}>{expense.status === 'allocated' ? '+' : '-'}{Number(expense.amount).toLocaleString()}</span>
                     <DeleteExpenseButton id={expense.id} />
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
                if(name) createWalletMutation.mutate(name, { onSuccess: () => { setIsWalletOpen(false); useToast().toast({ title: t("success"), description: t("wallet_created") }); } });
              }} disabled={createWalletMutation.isPending}>{t("create_wallet")}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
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
    defaultValues: { userId: user?.id || "", amount: "", description: "", status: "consumed", walletType: defaultWallet },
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

function DeleteExpenseButton({ id }: { id: number }) {
  const { mutate, isPending } = useDeleteExpense();
  return (
    <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" disabled={isPending} onClick={() => mutate(id)}><Trash2 size={16} /></Button>
  );
}

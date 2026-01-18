import { Layout } from "@/components/Layout";
import { useExpenses, useCreateExpense, useDeleteExpense } from "@/hooks/use-expenses";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertExpenseSchema, type InsertExpense } from "@shared/schema";
import { Loader2, Plus, Trash2, Wallet } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useState } from "react";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

import { z } from "zod";

export default function Expenses() {
  const { t } = useTranslation();
  const { data: expenses, isLoading } = useExpenses();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedWallet, setSelectedWallet] = useState<string>("general");

  const wallets = [
    { id: "general", name: t("general_wallet") },
    { id: "رعاية الوقف", name: "رعاية الوقف" },
    { id: "وقف مسجد الأبيض", name: "وقف مسجد الأبيض" },
    { id: "وقف المسجد الإسلامي", name: "وقف المسجد الإسلامي" }
  ];

  const isWaqfWallet = selectedWallet !== "general";

  const filteredExpenses = expenses?.filter(e => (e as any).walletType === selectedWallet) || [];

  const totalAllocated = filteredExpenses.reduce((sum, e) => sum + (e.status === 'allocated' ? Number(e.amount) : 0), 0);
  const totalConsumed = filteredExpenses.reduce((sum, e) => sum + (e.status === 'consumed' ? Number(e.amount) : 0), 0);
  const balance = totalAllocated - totalConsumed;

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("expense_wallet")}</h1>
            <div className="flex gap-2 mt-2">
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
            </div>
          </div>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button size="lg"><Plus className="mr-2 h-4 w-4" /> {t("add_record")}</Button>
            </DialogTrigger>
            <DialogContent>
              <ExpenseForm 
                onSuccess={() => setIsAddOpen(false)} 
                defaultWallet={selectedWallet}
                currentBalance={balance}
              />
            </DialogContent>
          </Dialog>
        </div>

        {/* Balance Card */}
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
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground truncate">{t("total_allocated")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl lg:text-2xl font-bold text-emerald-600 truncate">+{totalAllocated.toLocaleString()}</div>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground truncate">{t("total_consumed")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl lg:text-2xl font-bold text-rose-600 truncate">-{totalConsumed.toLocaleString()}</div>
            </CardContent>
          </Card>
        </div>

        {/* List */}
        <div className="bg-card rounded-xl border border-border shadow-sm">
          <div className="p-6 border-b border-border">
            <h3 className="font-semibold text-lg">{t("transaction_history")} - {wallets.find(w => w.id === selectedWallet)?.name}</h3>
          </div>
          <div className="divide-y divide-border">
            {isLoading ? <div className="p-6 text-center">{t("loading")}</div> : 
             filteredExpenses.length === 0 ? <div className="p-6 text-center text-muted-foreground">{t("no_records")}</div> :
             filteredExpenses.map((expense) => (
               <div key={expense.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                 <div className="flex items-center gap-4">
                   <div className={`h-10 w-10 rounded-full flex items-center justify-center ${expense.status === 'allocated' ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                     {expense.status === 'allocated' ? <Plus size={18} /> : <Wallet size={18} />}
                   </div>
                   <div>
                     <p className="font-medium font-arabic">{expense.description}</p>
                     <p className="text-xs text-muted-foreground">{format(new Date(expense.createdAt!), 'MMM d, yyyy')}</p>
                   </div>
                 </div>
                 <div className="flex items-center gap-4">
                   <span className={`font-bold ${expense.status === 'allocated' ? 'text-emerald-600' : 'text-rose-600'}`}>
                     {expense.status === 'allocated' ? '+' : '-'}{Number(expense.amount).toLocaleString()}
                   </span>
                   <DeleteExpenseButton id={expense.id} />
                 </div>
               </div>
             ))
            }
          </div>
        </div>
      </div>
    </Layout>
  );
}

function ExpenseForm({ onSuccess, defaultWallet, currentBalance }: { onSuccess: () => void, defaultWallet: string, currentBalance: number }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useCreateExpense();
  const { user } = useAuth();
  const { toast } = useToast();

  const isWaqfWallet = defaultWallet !== "general";

  const form = useForm<InsertExpense & { walletType: string }>({
    resolver: zodResolver(insertExpenseSchema.extend({ walletType: z.string() })),
    defaultValues: {
      userId: user?.id || "",
      amount: "",
      description: "",
      status: "consumed",
      walletType: defaultWallet,
    },
  });

  const onSubmit = (data: any) => {
    if(!user?.id) return;
    
    const amount = Number(data.amount);

    // Safety check: Don't allow manual top-ups for waqf wallets
    if (isWaqfWallet && data.status === 'allocated') {
      toast({ 
        title: t("error"), 
        description: "Waqf wallets can only be funded from distributions",
        variant: "destructive"
      });
      return;
    }

    // New check: Prevent consuming more than available credit
    if (data.status === 'consumed' && amount > currentBalance) {
      toast({ 
        title: t("error"), 
        description: t("insufficient_balance") || "Insufficient balance in this wallet",
        variant: "destructive"
      });
      return;
    }

    mutate({ ...data, userId: user.id, amount: data.amount.toString() }, {
      onSuccess: () => {
        toast({ title: t("success"), description: t("record_saved") });
        onSuccess();
      }
    });
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="walletType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("wallet")}</FormLabel>
              <FormControl>
                <select 
                  {...field} 
                  disabled={isWaqfWallet}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 font-arabic"
                >
                  <option value="general">{t("general_wallet")}</option>
                  <option value="رعاية الوقف">رعاية الوقف</option>
                  <option value="وقف مسجد الأبيض">وقف مسجد الأبيض</option>
                  <option value="وقف المسجد الإسلامي">وقف المسجد الإسلامي</option>
                </select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t("description")}</FormLabel>
              <FormControl><Input {...field} className="font-arabic" /></FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="amount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("amount")}</FormLabel>
                <FormControl><Input type="number" {...field} /></FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t("type")}</FormLabel>
                <FormControl>
                  <select 
                    {...field} 
                    disabled={isWaqfWallet}
                    value={isWaqfWallet ? "consumed" : field.value || ""} 
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <option value="consumed">{t("expense")}</option>
                    {!isWaqfWallet && <option value="allocated">{t("topup")}</option>}
                  </select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {t("save_record")}
        </Button>
      </form>
    </Form>
  );
}

function DeleteExpenseButton({ id }: { id: number }) {
  const { mutate, isPending } = useDeleteExpense();
  return (
    <Button 
      variant="ghost" 
      size="icon" 
      className="text-muted-foreground hover:text-destructive"
      disabled={isPending}
      onClick={() => mutate(id)}
    >
      <Trash2 size={16} />
    </Button>
  );
}

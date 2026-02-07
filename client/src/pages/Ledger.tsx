import { Layout } from "@/components/Layout";
import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Download, TrendingUp, TrendingDown, DollarSign, FileText, Loader2, Plus, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertExpenseSchema, type InsertExpense } from "@shared/schema";
import { useCreateExpense, useUpdateExpense, useDeleteExpense } from "@/hooks/use-expenses";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";

interface LedgerEntry {
  id: string;
  date: string;
  type: 'payment' | 'expense';
  description: string;
  amountIn: number;
  amountOut: number;
  runningBalance: number;
  store?: string;
  month?: string;
  year?: number;
  walletType?: string;
  isEditable?: boolean;
  expenseId?: number;
}

interface LedgerResponse {
  entries: LedgerEntry[];
  summary: {
    totalIncome: number;
    totalExpenses: number;
    availableCredit: number;
    transactionCount: number;
  };
}

export default function Ledger() {
  const { t, i18n } = useTranslation();
  const currentYear = new Date().getFullYear();
  const [yearFilter, setYearFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<LedgerEntry | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<LedgerEntry | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { mutate: updateExpense, isPending: isUpdating } = useUpdateExpense();
  const { mutate: deleteExpense, isPending: isDeleting } = useDeleteExpense();

  const years = Array.from({ length: 5 }, (_, i) => (currentYear - 2 + i).toString());

  const { data: ledgerData, isLoading } = useQuery<LedgerResponse>({
    queryKey: ["/api/ledger", yearFilter, typeFilter],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (yearFilter !== 'all') params.set('year', yearFilter);
      if (typeFilter !== 'all') params.set('type', typeFilter);
      const res = await fetch(`/api/ledger?${params.toString()}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch ledger");
      return res.json();
    },
    staleTime: 0,
  });

  const summary = ledgerData?.summary || { totalIncome: 0, totalExpenses: 0, availableCredit: 0, transactionCount: 0 };
  const entries = ledgerData?.entries || [];

  const handleExportPDF = () => {
    const url = `/api/reports/ledger/pdf?year=${encodeURIComponent(yearFilter)}&type=${encodeURIComponent(typeFilter)}&lang=${i18n.language}`;
    window.open(url, '_blank');
  };

  const handleExpenseAdded = () => {
    setIsAddExpenseOpen(false);
    queryClient.invalidateQueries({ queryKey: ["/api/ledger"] });
  };

  const handleDelete = () => {
    if (!deletingEntry?.expenseId) return;
    deleteExpense(deletingEntry.expenseId, {
      onSuccess: () => {
        toast({ title: t("success"), description: t("expense_deleted") });
        setDeletingEntry(null);
        queryClient.invalidateQueries({ queryKey: ["/api/ledger"] });
      },
      onError: () => {
        toast({ title: t("error"), description: t("delete_failed"), variant: "destructive" });
      },
    });
  };

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground" data-testid="text-ledger-title">{t("ledger")}</h1>
            <p className="text-muted-foreground mt-1" data-testid="text-ledger-desc">{t("ledger_description")}</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Select value={yearFilter} onValueChange={setYearFilter}>
              <SelectTrigger className="w-[130px]" data-testid="select-ledger-year">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("all_years")}</SelectItem>
                {years.map(y => (
                  <SelectItem key={y} value={y}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[140px]" data-testid="select-ledger-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("all_types")}</SelectItem>
                <SelectItem value="payment">{t("payments")}</SelectItem>
                <SelectItem value="expense">{t("expenses")}</SelectItem>
              </SelectContent>
            </Select>

            <Dialog open={isAddExpenseOpen} onOpenChange={setIsAddExpenseOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-add-expense">
                  <Plus className="mr-2 h-4 w-4" /> {t("add_expense")}
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle className="font-arabic">{t("add_expense")}</DialogTitle>
                </DialogHeader>
                <LedgerExpenseForm onSuccess={handleExpenseAdded} />
              </DialogContent>
            </Dialog>

            <Button variant="outline" onClick={handleExportPDF} data-testid="button-export-ledger-pdf">
              <Download className="mr-2 h-4 w-4" /> {t("export_pdf")}
            </Button>
          </div>
        </div>

        <div className="grid md:grid-cols-4 gap-4">
          <Card className="bg-primary text-primary-foreground border-none shadow-lg shadow-primary/25 overflow-hidden">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white/10 rounded-lg shrink-0"><DollarSign size={20} /></div>
                <div className="min-w-0">
                  <p className="text-xs opacity-80 font-medium truncate">{t("available_credit")}</p>
                  <h3 className="text-xl font-bold tracking-tight truncate" data-testid="text-available-credit">{summary.availableCredit.toLocaleString()}</h3>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 dark:bg-green-900/30 rounded-lg shrink-0"><TrendingUp size={20} className="text-green-600" /></div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground font-medium truncate">{t("total_income")}</p>
                  <h3 className="text-xl font-bold tracking-tight text-green-700 dark:text-green-400 truncate" data-testid="text-total-income">{summary.totalIncome.toLocaleString()}</h3>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-lg shrink-0"><TrendingDown size={20} className="text-red-600" /></div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground font-medium truncate">{t("total_expenses_label")}</p>
                  <h3 className="text-xl font-bold tracking-tight text-red-700 dark:text-red-400 truncate" data-testid="text-total-expenses">{summary.totalExpenses.toLocaleString()}</h3>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card className="overflow-hidden">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg shrink-0"><FileText size={20} className="text-blue-600" /></div>
                <div className="min-w-0">
                  <p className="text-xs text-muted-foreground font-medium truncate">{t("transaction_count")}</p>
                  <h3 className="text-xl font-bold tracking-tight truncate" data-testid="text-transaction-count">{summary.transactionCount.toLocaleString()}</h3>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <Card>
          <div className="p-6 border-b border-border">
            <h3 className="font-semibold text-lg">{t("all_transactions")}</h3>
          </div>
          <div className="overflow-x-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loader-ledger" />
              </div>
            ) : entries.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground" data-testid="text-no-transactions">
                {t("no_transactions")}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("date")}</TableHead>
                    <TableHead>{t("type")}</TableHead>
                    <TableHead>{t("description")}</TableHead>
                    <TableHead className="text-right">{t("amount_in")}</TableHead>
                    <TableHead className="text-right">{t("amount_out")}</TableHead>
                    <TableHead className="text-right">{t("running_balance")}</TableHead>
                    <TableHead className="text-center">{t("actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {entries.map((entry) => (
                    <TableRow key={entry.id} data-testid={`row-ledger-${entry.id}`}>
                      <TableCell className="whitespace-nowrap text-sm">
                        {new Date(entry.date).toLocaleDateString(i18n.language === 'ar' ? 'ar-SD' : 'en-US')}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={entry.type === 'payment' ? 'default' : 'destructive'}
                          className="text-xs"
                          data-testid={`badge-type-${entry.id}`}
                        >
                          {entry.type === 'payment' ? t("payment_type") : t("expense_type")}
                        </Badge>
                      </TableCell>
                      <TableCell className="max-w-[250px] truncate font-arabic text-sm" data-testid={`text-desc-${entry.id}`}>
                        {entry.description}
                      </TableCell>
                      <TableCell className={cn("text-right whitespace-nowrap font-medium", entry.amountIn > 0 && "text-green-700 dark:text-green-400")}>
                        {entry.amountIn > 0 ? `+${entry.amountIn.toLocaleString()}` : '-'}
                      </TableCell>
                      <TableCell className={cn("text-right whitespace-nowrap font-medium", entry.amountOut > 0 && "text-red-700 dark:text-red-400")}>
                        {entry.amountOut > 0 ? `-${entry.amountOut.toLocaleString()}` : '-'}
                      </TableCell>
                      <TableCell className={cn(
                        "text-right whitespace-nowrap font-bold",
                        entry.runningBalance >= 0 ? "text-green-700 dark:text-green-400" : "text-red-700 dark:text-red-400"
                      )} data-testid={`text-balance-${entry.id}`}>
                        {entry.runningBalance.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-center">
                        {entry.isEditable ? (
                          <div className="flex items-center justify-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setEditingEntry(entry)}
                              data-testid={`button-edit-expense-${entry.expenseId}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setDeletingEntry(entry)}
                              data-testid={`button-delete-expense-${entry.expenseId}`}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-xs">-</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </Card>
      </div>

      <Dialog open={!!editingEntry} onOpenChange={(open) => !open && setEditingEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-arabic">{t("edit_expense")}</DialogTitle>
          </DialogHeader>
          {editingEntry && (
            <EditExpenseForm
              entry={editingEntry}
              onSuccess={() => {
                setEditingEntry(null);
                queryClient.invalidateQueries({ queryKey: ["/api/ledger"] });
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!deletingEntry} onOpenChange={(open) => !open && setDeletingEntry(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-arabic">{t("delete_expense")}</DialogTitle>
            <DialogDescription className="font-arabic pt-2">
              {t("confirm_delete_expense")}
            </DialogDescription>
          </DialogHeader>
          {deletingEntry && (
            <div className="space-y-4">
              <Card className="overflow-hidden">
                <CardContent className="pt-4 pb-4">
                  <div className="space-y-1">
                    <p className="text-sm font-medium font-arabic">{deletingEntry.description}</p>
                    <p className="text-sm text-red-600 dark:text-red-400 font-bold">{deletingEntry.amountOut.toLocaleString()} SDG</p>
                  </div>
                </CardContent>
              </Card>
              <DialogFooter className="gap-2">
                <Button variant="outline" onClick={() => setDeletingEntry(null)} data-testid="button-cancel-delete">
                  {t("cancel")}
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                  data-testid="button-confirm-delete-expense"
                >
                  {isDeleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t("delete")}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function EditExpenseForm({ entry, onSuccess }: { entry: LedgerEntry; onSuccess: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useUpdateExpense();
  const { toast } = useToast();

  const form = useForm({
    defaultValues: {
      description: entry.description,
      amount: entry.amountOut.toString(),
    },
  });

  const onSubmit = (data: any) => {
    if (!entry.expenseId) return;
    mutate(
      { id: entry.expenseId, data: { description: data.description, amount: data.amount.toString() } },
      {
        onSuccess: () => {
          toast({ title: t("success"), description: t("expense_updated") });
          onSuccess();
        },
        onError: () => {
          toast({ title: t("error"), description: t("update_failed"), variant: "destructive" });
        },
      }
    );
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("description")}</label>
        <Input {...form.register("description", { required: true })} className="font-arabic" data-testid="input-edit-description" />
      </div>
      <div className="space-y-2">
        <label className="text-sm font-medium">{t("amount")}</label>
        <Input type="number" step="0.01" {...form.register("amount", { required: true })} data-testid="input-edit-amount" />
      </div>
      <Button type="submit" className="w-full" disabled={isPending} data-testid="button-save-edit-expense">
        {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {t("save")}
      </Button>
    </form>
  );
}

function LedgerExpenseForm({ onSuccess }: { onSuccess: () => void }) {
  const { t } = useTranslation();
  const { mutate, isPending } = useCreateExpense();
  const { user } = useAuth();
  const { toast } = useToast();

  const form = useForm<InsertExpense>({
    resolver: zodResolver(insertExpenseSchema),
    defaultValues: {
      userId: user?.id || "",
      amount: "",
      description: "",
      status: "consumed",
      walletType: "operational",
      month: new Date().toLocaleString('en-US', { month: 'long' }),
      year: new Date().getFullYear(),
    },
  });

  const onSubmit = (data: any) => {
    if (!user?.id) return;
    mutate(
      { ...data, userId: user.id, amount: data.amount.toString(), walletType: "operational" },
      {
        onSuccess: () => {
          toast({ title: t("success"), description: t("expense_recorded") });
          onSuccess();
        },
      }
    );
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField control={form.control} name="description" render={({ field }) => (
          <FormItem>
            <FormLabel>{t("description")}</FormLabel>
            <FormControl><Input {...field} className="font-arabic" data-testid="input-expense-description" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="amount" render={({ field }) => (
          <FormItem>
            <FormLabel>{t("amount")}</FormLabel>
            <FormControl><Input type="number" {...field} data-testid="input-expense-amount" /></FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <Button type="submit" className="w-full" disabled={isPending} data-testid="button-submit-expense">
          {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} {t("save_record")}
        </Button>
      </form>
    </Form>
  );
}

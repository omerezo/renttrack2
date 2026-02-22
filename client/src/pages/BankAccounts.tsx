import { useState, useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  Plus,
  Pencil,
  Trash2,
  Link2,
  Unlink,
  ArrowDownCircle,
  ArrowUpCircle,
  Landmark,
  Loader2,
  X,
  FileDown,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import type { BankAccount, BankAccountConnection, BankTransaction } from "@shared/schema";

export default function BankAccounts() {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<BankAccount | null>(null);
  const [connectingAccountId, setConnectingAccountId] = useState<number | null>(null);
  const [txAccountId, setTxAccountId] = useState<number | null>(null);
  const [editingTx, setEditingTx] = useState<{ tx: BankTransaction; bankAccountId: number } | null>(null);
  const [deletingTx, setDeletingTx] = useState<{ id: number; bankAccountId: number } | null>(null);

  const { data: accounts = [], isLoading } = useQuery<BankAccount[]>({
    queryKey: ["/api/bank-accounts"],
  });

  const { data: allConnections = [] } = useQuery<BankAccountConnection[]>({
    queryKey: ["/api/bank-account-connections"],
  });

  const { data: ledgerData } = useQuery<{ summary: { availableCredit: number } }>({
    queryKey: ["/api/ledger"],
  });

  const { data: expensesData } = useQuery<any[]>({
    queryKey: ["/api/expenses"],
  });

  const { data: walletsData } = useQuery<any[]>({
    queryKey: ["/api/wallets"],
  });

  const allSources = useMemo(() => {
    const sources: { id: string; label: string }[] = [
      { id: "main", label: t("main_system") },
      { id: "رعاية الوقف", label: "رعاية الوقف" },
      { id: "وقف مسجد الأبيض", label: "وقف مسجد الأبيض" },
      { id: "وقف المسجد الإسلامي", label: "وقف المسجد الإسلامي" },
    ];
    const custom = (Array.isArray(walletsData) ? walletsData : []).map((w: any) => ({
      id: w.name as string,
      label: w.name as string,
    }));
    const builtInIds = new Set(sources.map(s => s.id));
    const filteredCustom = custom.filter(c => !builtInIds.has(c.id));
    return [...sources, ...filteredCustom];
  }, [walletsData, t]);

  const connectedSourcesMap = useMemo(() => {
    const map = new Map<string, number>();
    allConnections.forEach((c) => {
      map.set(c.source, c.bankAccountId);
    });
    return map;
  }, [allConnections]);

  const getConnectionsForAccount = (accountId: number): BankAccountConnection[] => {
    return allConnections.filter(c => c.bankAccountId === accountId);
  };

  const getSourceBalance = (source: string): number => {
    if (source === "main") {
      return ledgerData?.summary?.availableCredit || 0;
    }
    const walletExpenses = (expensesData || []).filter((e: any) => e.walletType === source);
    const totalAllocated = walletExpenses.reduce(
      (sum: number, e: any) => sum + (e.status === "allocated" ? Number(e.amount) : 0),
      0
    );
    const totalConsumed = walletExpenses.reduce(
      (sum: number, e: any) => sum + (e.status === "consumed" ? Number(e.amount) : 0),
      0
    );
    return totalAllocated - totalConsumed;
  };

  const getTotalSourceBalance = (accountId: number): number => {
    const connections = getConnectionsForAccount(accountId);
    return connections.reduce((sum, c) => sum + getSourceBalance(c.source), 0);
  };

  const createMutation = useMutation({
    mutationFn: async (data: { bankName: string; accountNumber: string; notes?: string }) => {
      const res = await apiRequest("POST", "/api/bank-accounts", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      toast({ title: t("success"), description: t("bank_account_created") });
      setIsAddOpen(false);
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/bank-accounts/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      toast({ title: t("success"), description: t("bank_account_updated") });
      setEditingAccount(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/bank-accounts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/bank-account-connections"] });
      toast({ title: t("success"), description: t("bank_account_deleted") });
      setDeletingAccount(null);
    },
  });

  const connectMutation = useMutation({
    mutationFn: async ({ id, source }: { id: number; source: string }) => {
      const res = await apiRequest("POST", `/api/bank-accounts/${id}/connect`, { source });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-account-connections"] });
      toast({ title: t("success"), description: t("connected_successfully") });
    },
    onError: (err: any) => {
      toast({ title: t("error"), description: err.message || t("source_already_connected"), variant: "destructive" });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async ({ id, source }: { id: number; source: string }) => {
      const res = await apiRequest("POST", `/api/bank-accounts/${id}/disconnect`, { source });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-account-connections"] });
      toast({ title: t("success"), description: t("disconnected_successfully") });
    },
  });

  const addTxMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("POST", `/api/bank-accounts/${id}/transactions`, data);
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts", variables.id, "transactions"] });
      toast({ title: t("success"), description: t("transaction_added") });
      setTxAccountId(null);
    },
  });

  const updateTxMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/bank-transactions/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      accounts.forEach((a) => {
        queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts", a.id, "transactions"] });
      });
      toast({ title: t("success"), description: t("transaction_updated") });
      setEditingTx(null);
    },
  });

  const deleteTxMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/bank-transactions/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts"] });
      accounts.forEach((a) => {
        queryClient.invalidateQueries({ queryKey: ["/api/bank-accounts", a.id, "transactions"] });
      });
      toast({ title: t("success"), description: t("transaction_deleted") });
      setDeletingTx(null);
    },
  });

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground" data-testid="text-bank-accounts-title">
              {t("bank_accounts")}
            </h1>
            <p className="text-muted-foreground mt-1">{t("bank_accounts_desc")}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                window.open(`/api/bank-accounts/export-pdf?lang=${i18n.language}`, '_blank');
              }}
              data-testid="button-export-bank-pdf"
            >
              <FileDown className="h-4 w-4" />
              {t("export_pdf")}
            </Button>
            <Button onClick={() => setIsAddOpen(true)} data-testid="button-add-bank-account">
              <Plus className="h-4 w-4" />
              {t("add_bank_account")}
            </Button>
          </div>
        </div>

        {isLoading ? (
          <div className="flex justify-center p-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : accounts.length === 0 ? (
          <Card className="p-12 text-center">
            <Landmark className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">{t("no_bank_accounts")}</p>
          </Card>
        ) : (
          <div className="grid gap-6">
            {accounts.map((account) => (
              <BankAccountCard
                key={account.id}
                account={account}
                connections={getConnectionsForAccount(account.id)}
                totalSourceBalance={getTotalSourceBalance(account.id)}
                getSourceBalance={getSourceBalance}
                allSources={allSources}
                connectedSourcesMap={connectedSourcesMap}
                onEdit={() => setEditingAccount(account)}
                onDelete={() => setDeletingAccount(account)}
                onConnect={() => setConnectingAccountId(account.id)}
                onDisconnect={(source) => disconnectMutation.mutate({ id: account.id, source })}
                onAddTransaction={() => setTxAccountId(account.id)}
                onEditTransaction={(tx) => setEditingTx({ tx, bankAccountId: account.id })}
                onDeleteTransaction={(txId) => setDeletingTx({ id: txId, bankAccountId: account.id })}
                t={t}
              />
            ))}
          </div>
        )}
      </div>

      <AccountFormDialog
        open={isAddOpen}
        onOpenChange={setIsAddOpen}
        onSubmit={(data) => createMutation.mutate(data)}
        isPending={createMutation.isPending}
        title={t("add_bank_account")}
        t={t}
      />

      {editingAccount && (
        <AccountFormDialog
          open={!!editingAccount}
          onOpenChange={() => setEditingAccount(null)}
          onSubmit={(data) => updateMutation.mutate({ id: editingAccount.id, data })}
          isPending={updateMutation.isPending}
          title={t("edit_bank_account")}
          defaultValues={editingAccount}
          t={t}
        />
      )}

      <Dialog open={!!deletingAccount} onOpenChange={() => setDeletingAccount(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("delete_bank_account")}</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">{t("confirm_delete_bank_account")}</p>
          <p className="font-medium mt-2">{deletingAccount?.bankName} - {deletingAccount?.accountNumber}</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeletingAccount(null)} data-testid="button-cancel-delete-account">
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingAccount && deleteMutation.mutate(deletingAccount.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete-account"
            >
              {deleteMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!connectingAccountId} onOpenChange={() => setConnectingAccountId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("connect_source")}</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground mb-4">{t("select_source")}</p>
          <div className="space-y-2">
            {allSources.map((source) => {
              const connectedToAccountId = connectedSourcesMap.get(source.id);
              const isUsedByOther = connectedToAccountId !== undefined && connectedToAccountId !== connectingAccountId;
              const isAlreadyConnected = connectedToAccountId === connectingAccountId;
              return (
                <Button
                  key={source.id}
                  variant="outline"
                  className="w-full justify-start gap-2"
                  disabled={isUsedByOther || isAlreadyConnected || connectMutation.isPending}
                  onClick={() =>
                    connectingAccountId && connectMutation.mutate({ id: connectingAccountId, source: source.id })
                  }
                  data-testid={`button-connect-source-${source.id}`}
                >
                  <Link2 className="h-4 w-4" />
                  {source.label}
                  {isUsedByOther && (
                    <Badge variant="secondary" className="text-xs">
                      {t("connected_to_other")}
                    </Badge>
                  )}
                  {isAlreadyConnected && (
                    <Badge variant="default" className="text-xs">
                      {t("already_connected")}
                    </Badge>
                  )}
                </Button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>

      {txAccountId && (
        <TransactionFormDialog
          open={!!txAccountId}
          onOpenChange={() => setTxAccountId(null)}
          onSubmit={(data) => txAccountId && addTxMutation.mutate({ id: txAccountId, data })}
          isPending={addTxMutation.isPending}
          t={t}
        />
      )}

      {editingTx && (
        <TransactionFormDialog
          open={!!editingTx}
          onOpenChange={() => setEditingTx(null)}
          onSubmit={(data) => editingTx && updateTxMutation.mutate({ id: editingTx.tx.id, data })}
          isPending={updateTxMutation.isPending}
          t={t}
          defaultValues={editingTx.tx}
          isEdit
        />
      )}

      <Dialog open={!!deletingTx} onOpenChange={() => setDeletingTx(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("delete")}</DialogTitle>
          </DialogHeader>
          <p className="text-muted-foreground">{t("confirm_delete_transaction")}</p>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeletingTx(null)} data-testid="button-cancel-delete-tx">
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={() => deletingTx && deleteTxMutation.mutate(deletingTx.id)}
              disabled={deleteTxMutation.isPending}
              data-testid="button-confirm-delete-tx"
            >
              {deleteTxMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}

function BankAccountCard({
  account,
  connections,
  totalSourceBalance,
  getSourceBalance,
  allSources,
  connectedSourcesMap,
  onEdit,
  onDelete,
  onConnect,
  onDisconnect,
  onAddTransaction,
  onEditTransaction,
  onDeleteTransaction,
  t,
}: {
  account: BankAccount;
  connections: BankAccountConnection[];
  totalSourceBalance: number;
  getSourceBalance: (source: string) => number;
  allSources: { id: string; label: string }[];
  connectedSourcesMap: Map<string, number>;
  onEdit: () => void;
  onDelete: () => void;
  onConnect: () => void;
  onDisconnect: (source: string) => void;
  onAddTransaction: () => void;
  onEditTransaction: (tx: BankTransaction) => void;
  onDeleteTransaction: (id: number) => void;
  t: (key: string) => string;
}) {
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [txOpen, setTxOpen] = useState(false);

  const { data: transactions = [] } = useQuery<BankTransaction[]>({
    queryKey: ["/api/bank-accounts", account.id, "transactions"],
    queryFn: async () => {
      const res = await fetch(`/api/bank-accounts/${account.id}/transactions`, { credentials: "include" });
      return res.json();
    },
  });

  const totalDeposits = transactions.reduce((sum, tx) => sum + (tx.type === "deposit" ? Number(tx.amount) : 0), 0);
  const totalWithdrawals = transactions.reduce((sum, tx) => sum + (tx.type === "withdrawal" ? Number(tx.amount) : 0), 0);
  const manualBalance = totalDeposits - totalWithdrawals;
  const expectedBalance = totalSourceBalance + manualBalance;

  const getSourceLabel = (sourceId: string) => {
    return allSources.find((s) => s.id === sourceId)?.label || sourceId;
  };

  return (
    <Card className="overflow-visible" data-testid={`card-bank-account-${account.id}`}>
      <div className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Landmark className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="font-semibold text-lg" data-testid={`text-bank-name-${account.id}`}>
                {account.bankName}
              </h3>
              <p className="text-sm text-muted-foreground" data-testid={`text-account-number-${account.id}`}>
                {account.accountNumber}
              </p>
              {account.notes && <p className="text-xs text-muted-foreground mt-1">{account.notes}</p>}
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={onEdit} data-testid={`button-edit-account-${account.id}`}>
              <Pencil className="h-4 w-4" />
            </Button>
            <Button size="icon" variant="ghost" onClick={onDelete} data-testid={`button-delete-account-${account.id}`}>
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>
          </div>
        </div>

        <div className="mb-4 p-3 rounded-md bg-muted/50">
          <div
            className="flex flex-wrap items-center justify-between gap-2 cursor-pointer select-none"
            onClick={() => setSourcesOpen(!sourcesOpen)}
            data-testid={`toggle-sources-${account.id}`}
          >
            <div className="flex items-center gap-2">
              {sourcesOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              <Link2 className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">{t("connected_sources")}</span>
              {connections.length > 0 && (
                <Badge variant="secondary" className="text-xs">{connections.length}</Badge>
              )}
            </div>
            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); onConnect(); }} data-testid={`button-connect-${account.id}`}>
              <Plus className="h-3 w-3" />
              {t("add_source")}
            </Button>
          </div>
          {sourcesOpen && (
            <div className="mt-2">
              {connections.length === 0 ? (
                <span className="text-sm text-muted-foreground" data-testid={`text-not-connected-${account.id}`}>
                  {t("not_connected")}
                </span>
              ) : (
                <div className="overflow-x-auto -mx-1">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50">
                        <th className="text-start px-2 py-1.5 text-xs font-medium text-muted-foreground">{t("source")}</th>
                        <th className="text-end px-2 py-1.5 text-xs font-medium text-muted-foreground">{t("balance")}</th>
                        <th className="w-10 px-1 py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {connections.map((conn) => (
                        <tr key={conn.id} className="border-b border-border/30 last:border-0">
                          <td className="px-2 py-1.5 font-medium font-arabic truncate max-w-[200px]" data-testid={`badge-connection-${account.id}-${conn.source}`}>
                            {getSourceLabel(conn.source)}
                          </td>
                          <td className="px-2 py-1.5 text-end tabular-nums text-muted-foreground">
                            {getSourceBalance(conn.source).toLocaleString()}
                          </td>
                          <td className="px-1 py-1.5 text-center">
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-6 w-6"
                              onClick={() => onDisconnect(conn.source)}
                              data-testid={`button-disconnect-${account.id}-${conn.source}`}
                            >
                              <X className="h-3 w-3 text-destructive" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
          <div className="p-3 rounded-md bg-muted/30 text-center">
            <p className="text-xs text-muted-foreground">{t("system_balance")}</p>
            <p className="text-lg font-bold text-primary" data-testid={`text-source-balance-${account.id}`}>
              {totalSourceBalance.toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-md bg-emerald-500/10 text-center">
            <p className="text-xs text-muted-foreground">{t("total_deposits")}</p>
            <p className="text-lg font-bold text-emerald-600" data-testid={`text-deposits-${account.id}`}>
              {totalDeposits.toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-md bg-rose-500/10 text-center">
            <p className="text-xs text-muted-foreground">{t("total_withdrawals")}</p>
            <p className="text-lg font-bold text-rose-600" data-testid={`text-withdrawals-${account.id}`}>
              {totalWithdrawals.toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-md bg-primary/5 text-center">
            <p className="text-xs text-muted-foreground">{t("expected_balance")}</p>
            <p className="text-lg font-bold" data-testid={`text-expected-balance-${account.id}`}>
              {expectedBalance.toLocaleString()}
            </p>
          </div>
        </div>

        <div>
          <div
            className="flex flex-wrap items-center justify-between gap-2 mb-3 cursor-pointer select-none"
            onClick={() => setTxOpen(!txOpen)}
            data-testid={`toggle-tx-${account.id}`}
          >
            <div className="flex items-center gap-2">
              {txOpen ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
              <h4 className="font-medium text-sm">{t("manual_transactions")}</h4>
              {transactions.length > 0 && (
                <Badge variant="secondary" className="text-xs">{transactions.length}</Badge>
              )}
            </div>
            <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); onAddTransaction(); }} data-testid={`button-add-tx-${account.id}`}>
              <Plus className="h-3 w-3" />
              {t("add_transaction")}
            </Button>
          </div>
          {txOpen && (transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">{t("no_records")}</p>
          ) : (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between p-3 rounded-md bg-muted/20 hover-elevate"
                  data-testid={`row-tx-${tx.id}`}
                >
                  <div className="flex items-center gap-3">
                    {tx.type === "deposit" ? (
                      <ArrowDownCircle className="h-4 w-4 text-emerald-500" />
                    ) : (
                      <ArrowUpCircle className="h-4 w-4 text-rose-500" />
                    )}
                    <div>
                      <p className="text-sm font-medium">{tx.description}</p>
                      <p className="text-xs text-muted-foreground">
                        {tx.date ? new Date(tx.date).toLocaleDateString() : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold text-sm ${tx.type === "deposit" ? "text-emerald-600" : "text-rose-600"}`}
                    >
                      {tx.type === "deposit" ? "+" : "-"}
                      {Number(tx.amount).toLocaleString()}
                    </span>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onEditTransaction(tx)}
                      data-testid={`button-edit-tx-${tx.id}`}
                    >
                      <Pencil className="h-3 w-3" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => onDeleteTransaction(tx.id)}
                      data-testid={`button-delete-tx-${tx.id}`}
                    >
                      <Trash2 className="h-3 w-3 text-destructive" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </Card>
  );
}

function AccountFormDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  title,
  defaultValues,
  t,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { bankName: string; accountNumber: string; notes?: string }) => void;
  isPending: boolean;
  title: string;
  defaultValues?: BankAccount;
  t: (key: string) => string;
}) {
  const [bankName, setBankName] = useState(defaultValues?.bankName || "");
  const [accountNumber, setAccountNumber] = useState(defaultValues?.accountNumber || "");
  const [notes, setNotes] = useState(defaultValues?.notes || "");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim() || !accountNumber.trim()) return;
    onSubmit({ bankName: bankName.trim(), accountNumber: accountNumber.trim(), notes: notes.trim() || undefined });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>{t("bank_name")}</Label>
            <Input
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              required
              data-testid="input-bank-name"
            />
          </div>
          <div>
            <Label>{t("account_number")}</Label>
            <Input
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              required
              data-testid="input-account-number"
            />
          </div>
          <div>
            <Label>{t("notes")} ({t("optional")})</Label>
            <Textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              data-testid="input-bank-notes"
            />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isPending} data-testid="button-save-account">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save_account")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TransactionFormDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  t,
  defaultValues,
  isEdit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { type: string; amount: string; description: string; date?: string }) => void;
  isPending: boolean;
  t: (key: string) => string;
  defaultValues?: BankTransaction;
  isEdit?: boolean;
}) {
  const [type, setType] = useState(defaultValues?.type || "deposit");
  const [amount, setAmount] = useState(defaultValues ? String(Number(defaultValues.amount)) : "");
  const [description, setDescription] = useState(defaultValues?.description || "");
  const [date, setDate] = useState(
    defaultValues?.date ? new Date(defaultValues.date).toISOString().split("T")[0] : new Date().toISOString().split("T")[0]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !description.trim()) return;
    onSubmit({ type, amount, description: description.trim(), date });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isEdit ? t("edit_transaction") : t("add_transaction")}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label>{t("type")}</Label>
            <Select value={type} onValueChange={setType}>
              <SelectTrigger data-testid="select-tx-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="deposit">{t("deposit")}</SelectItem>
                <SelectItem value="withdrawal">{t("withdrawal")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>{t("amount")}</Label>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
              data-testid="input-tx-amount"
            />
          </div>
          <div>
            <Label>{t("description")}</Label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              data-testid="input-tx-description"
            />
          </div>
          <div>
            <Label>{t("date")}</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="input-tx-date" />
          </div>
          <DialogFooter>
            <Button type="submit" disabled={isPending} data-testid="button-save-transaction">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

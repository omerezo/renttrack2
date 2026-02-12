import { Layout } from "@/components/Layout";
import { usePayments } from "@/hooks/use-payments";
import { useStores } from "@/hooks/use-stores";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Printer, Search, FileText, ExternalLink, Image as ImageIcon, Pencil, Trash2, Loader2, Download, UploadCloud } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogTrigger, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import waqfLogo from "@assets/Logo_Elobied_Waqf2_1768848328353.png";
import type { Payment } from "@shared/schema";
import { exportToCSV, formatDateForExport } from "@/lib/exportUtils";
import { ObjectUploader } from "@/components/ObjectUploader";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export default function Payments() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const { data: payments, isLoading } = usePayments();
  const { data: stores } = useStores();
  
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  
  const [editAmount, setEditAmount] = useState("");
  const [editMonth, setEditMonth] = useState("");
  const [editYear, setEditYear] = useState("");
  const [editPaymentMethod, setEditPaymentMethod] = useState("");
  const [editRemarks, setEditRemarks] = useState("");
  const [editReceiptUrl, setEditReceiptUrl] = useState<string | null>(null);
  
  const isAdmin = user?.role === "admin";

  const updatePaymentMutation = useMutation({
    mutationFn: async (data: { id: number; updates: Partial<Payment> }) => {
      const response = await apiRequest("PUT", `/api/payments/${data.id}`, data.updates);
      if (!response.ok) throw new Error("Failed to update payment");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/dashboard"] });
      toast({ title: t("success"), description: t("payment_updated") || "Payment updated successfully" });
      setEditDialogOpen(false);
      setSelectedPayment(null);
    },
    onError: () => {
      toast({ title: t("error"), description: t("update_failed") || "Failed to update payment", variant: "destructive" });
    }
  });

  const deletePaymentMutation = useMutation({
    mutationFn: async (id: number) => {
      const response = await apiRequest("DELETE", `/api/payments/${id}`, {});
      if (!response.ok) throw new Error("Failed to delete payment");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/payments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats/dashboard"] });
      toast({ title: t("success"), description: t("payment_deleted") });
      setDeleteDialogOpen(false);
      setSelectedPayment(null);
    },
    onError: () => {
      toast({ title: t("error"), description: t("delete_failed"), variant: "destructive" });
    }
  });

  const handleEditClick = (payment: Payment) => {
    setSelectedPayment(payment);
    setEditAmount(String(payment.amount));
    setEditMonth(payment.month);
    setEditYear(String(payment.year));
    setEditPaymentMethod(payment.paymentMethod);
    setEditRemarks(payment.remarks || "");
    setEditReceiptUrl(payment.receiptUrl || null);
    setEditDialogOpen(true);
  };

  const handleDeleteClick = (payment: Payment) => {
    setSelectedPayment(payment);
    setDeleteDialogOpen(true);
  };

  const handleSaveEdit = () => {
    if (!selectedPayment) return;
    updatePaymentMutation.mutate({
      id: selectedPayment.id,
      updates: {
        amount: editAmount,
        month: editMonth,
        year: Number(editYear),
        paymentMethod: editPaymentMethod,
        remarks: editRemarks || null,
        receiptUrl: editReceiptUrl || null,
      }
    });
  };

  const handleConfirmDelete = () => {
    if (!selectedPayment) return;
    deletePaymentMutation.mutate(selectedPayment.id);
  };

  const filteredPayments = payments?.filter(p => {
    const store = stores?.find(s => s.id === p.storeId);
    const searchStr = `${store?.name} ${store?.tenantName} ${p.amount} ${p.month}`.toLowerCase();
    return searchStr.includes(searchTerm.toLowerCase());
  }) || [];

  const handleExportCSV = () => {
    if (!filteredPayments || filteredPayments.length === 0) {
      toast({ title: t("no_data_export"), variant: "destructive" });
      return;
    }
    
    const exportData = filteredPayments.map(p => {
      const store = stores?.find(s => s.id === p.storeId);
      return {
        id: p.id,
        store: store?.name || '',
        tenant: store?.tenantName || '',
        month: t(p.month.toLowerCase()),
        year: p.year,
        amount: p.amount,
        expectedRent: p.rentAtTime,
        paymentMethod: t(p.paymentMethod.toLowerCase().replace(/\s+/g, "_")),
        date: formatDateForExport(p.createdAt)
      };
    });

    const headers = [
      { key: 'id', label: '#' },
      { key: 'store', label: t('store') },
      { key: 'tenant', label: t('tenant') },
      { key: 'month', label: t('month') },
      { key: 'year', label: t('year') },
      { key: 'amount', label: t('paid_amount') },
      { key: 'expectedRent', label: t('expected_rent') },
      { key: 'paymentMethod', label: t('payment_method') },
      { key: 'date', label: t('date') }
    ];

    exportToCSV(exportData, `payments_${new Date().toISOString().split('T')[0]}`, headers);
    toast({ title: t("export_success") });
  };

  const handlePrintReceipt = (payment: any) => {
    const store = stores?.find(s => s.id === payment.storeId);
    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');
    
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("rent_receipt")}</title>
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
              background: #f0f0f0; 
              padding: 15px;
              display: flex;
              justify-content: center;
              align-items: center;
              gap: 20px;
              font-size: 1.5em;
              font-weight: bold;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <img src="${waqfLogo}" alt="Logo" style="height: 60px; margin: 0 auto 10px auto; display: block;" />
            <h1>${t("app_title")}</h1>
            <h2>${t("rent_receipt")}</h2>
          </div>
          <div class="receipt-row">
            <span class="label">${t("receipt_no")}:</span>
            <span>#REC-${payment.id}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("date")}:</span>
            <span>${format(new Date(payment.createdAt), 'dd/MM/yyyy')}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("tenant")}:</span>
            <span>${store?.tenantName || '-'}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("store")}:</span>
            <span>${store?.name || '-'}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("store_id")}:</span>
            <span>${store?.storeId || '-'}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("period")}:</span>
            <span>${t(payment.month.toLowerCase())} ${payment.year}</span>
          </div>
          <div class="receipt-row">
            <span class="label">${t("payment_method")}:</span>
            <span>${t(payment.paymentMethod.toLowerCase().replace(/\s+/g, "_"))}</span>
          </div>
          <div class="amount-container">
            <span>${t("paid_amount")}:</span>
            <span>${Number(payment.amount).toLocaleString()}</span>
          </div>
          <div class="footer">
            <div class="sig-box">${t("collector_signature")}</div>
            <div class="sig-box">${t("tenant_signature")}</div>
          </div>
          <p style="text-align: center; font-size: 0.8em; color: #666; margin-top: 40px;">${t("printed_on")}: ${timestamp}</p>
        </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex justify-between items-center flex-wrap gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("payments")}</h1>
            <p className="text-muted-foreground mt-1">{t("all_payments_history")}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative w-64">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder={t("search_payments")} 
                className="pl-8" 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <Button variant="outline" onClick={handleExportCSV} data-testid="button-export-payments">
              <Download className="h-4 w-4 mr-2" />
              {t("export_csv")}
            </Button>
          </div>
        </div>

        <div className="border border-border rounded-xl overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="text-center font-bold">{t("date")}</TableHead>
                <TableHead className="text-center font-bold">{t("store_id")}</TableHead>
                <TableHead className="text-center font-bold">{t("store")}</TableHead>
                <TableHead className="text-center font-bold">{t("tenant")}</TableHead>
                <TableHead className="text-center font-bold">{t("period")}</TableHead>
                <TableHead className="text-center font-bold">{t("paid_amount")}</TableHead>
                <TableHead className="text-center font-bold">{t("method")}</TableHead>
                <TableHead className="text-center font-bold">{t("remarks")}</TableHead>
                <TableHead className="text-center font-bold">{t("receipt")}</TableHead>
                <TableHead className="text-right font-bold">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={10} className="text-center py-8">{t("loading")}</TableCell></TableRow>
              ) : filteredPayments.length === 0 ? (
                <TableRow><TableCell colSpan={10} className="text-center py-8 text-muted-foreground">{t("no_records")}</TableCell></TableRow>
              ) : filteredPayments.map((payment) => {
                const store = stores?.find(s => s.id === payment.storeId);
                const paymentDate = payment.createdAt ? new Date(payment.createdAt) : new Date();
                return (
                  <TableRow key={payment.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="text-center">{format(paymentDate, 'dd/MM/yyyy')}</TableCell>
                    <TableCell className="text-center">{store?.storeId}</TableCell>
                    <TableCell className="text-center font-medium">{store?.name}</TableCell>
                    <TableCell className="text-center">{store?.tenantName}</TableCell>
                    <TableCell className="text-center">{t(payment.month.toLowerCase())} {payment.year}</TableCell>
                    <TableCell className="text-center font-bold text-emerald-600">{Number(payment.amount).toLocaleString()}</TableCell>
                    <TableCell className="text-center">{t(payment.paymentMethod.toLowerCase().replace(/\s+/g, "_"))}</TableCell>
                    <TableCell className="text-center text-muted-foreground text-sm">{payment.remarks || '-'}</TableCell>
                    <TableCell className="text-center">
                      {payment.receiptUrl ? (
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                              <ImageIcon className="h-4 w-4 text-blue-600" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-3xl">
                            <div className="flex flex-col items-center gap-4 py-4">
                              <img 
                                src={payment.receiptUrl} 
                                alt="Payment Receipt" 
                                className="max-w-full max-h-[70vh] rounded-lg shadow-md object-contain"
                              />
                              <Button asChild variant="outline">
                                <a href={payment.receiptUrl} target="_blank" rel="noopener noreferrer">
                                  <ExternalLink className="mr-2 h-4 w-4" /> {t("open_full_image")}
                                </a>
                              </Button>
                            </div>
                          </DialogContent>
                        </Dialog>
                      ) : "-"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="outline" size="sm" className="h-8" onClick={() => handlePrintReceipt(payment)} data-testid={`button-print-${payment.id}`}>
                          <Printer className="h-4 w-4 mr-2" /> {t("print_receipt")}
                        </Button>
                        {isAdmin && (
                          <>
                            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEditClick(payment)} data-testid={`button-edit-payment-${payment.id}`}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeleteClick(payment)} data-testid={`button-delete-payment-${payment.id}`}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Edit Payment Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("edit_payment") || "Edit Payment"}</DialogTitle>
              <DialogDescription>{t("edit_payment_description") || "Update the payment details below"}</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{t("paid_amount")}</Label>
                <Input
                  type="number"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  data-testid="input-edit-amount"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>{t("month")}</Label>
                  <Select value={editMonth} onValueChange={setEditMonth}>
                    <SelectTrigger data-testid="select-edit-month">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MONTHS.map(m => (
                        <SelectItem key={m} value={m}>{t(m.toLowerCase())}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>{t("year")}</Label>
                  <Input
                    type="number"
                    value={editYear}
                    onChange={(e) => setEditYear(e.target.value)}
                    data-testid="input-edit-year"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>{t("payment_method")}</Label>
                <Select value={editPaymentMethod} onValueChange={setEditPaymentMethod}>
                  <SelectTrigger data-testid="select-edit-method">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Cash">{t("cash")}</SelectItem>
                    <SelectItem value="Bank Transfer">{t("bank_transfer")}</SelectItem>
                    <SelectItem value="Mobile Money">{t("mobile_money")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>{t("receipt_image")}</Label>
                {editReceiptUrl && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
                    <ImageIcon className="h-4 w-4" />
                    <a href={editReceiptUrl} target="_blank" rel="noopener noreferrer" className="underline">{t("current_receipt")}</a>
                  </div>
                )}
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
                    setEditReceiptUrl(objectPath);
                    return {
                      method: "PUT",
                      url: uploadURL,
                      headers: { "Content-Type": file.type },
                    };
                  }}
                  buttonClassName="w-full bg-secondary text-secondary-foreground border border-border"
                >
                  <div className="flex items-center justify-center gap-2">
                    <UploadCloud size={16} />
                    {editReceiptUrl ? t("change_receipt") : t("upload_receipt")}
                  </div>
                </ObjectUploader>
              </div>
              <div className="space-y-2">
                <Label>{t("remarks")}</Label>
                <Input
                  value={editRemarks}
                  onChange={(e) => setEditRemarks(e.target.value)}
                  placeholder={t("remarks")}
                  data-testid="input-edit-remarks"
                />
              </div>
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">{t("cancel")}</Button>
              </DialogClose>
              <Button onClick={handleSaveEdit} disabled={updatePaymentMutation.isPending} data-testid="button-save-edit">
                {updatePaymentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("save") || "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Delete Payment Confirmation Dialog */}
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t("delete_payment")}</DialogTitle>
              <DialogDescription className="text-destructive">
                {t("delete_payment_warning")}
              </DialogDescription>
            </DialogHeader>
            {selectedPayment && (
              <div className="py-4 space-y-2 text-sm">
                <p><strong>{t("paid_amount")}:</strong> {Number(selectedPayment.amount).toLocaleString()}</p>
                <p><strong>{t("period")}:</strong> {t(selectedPayment.month.toLowerCase())} {selectedPayment.year}</p>
              </div>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">{t("cancel")}</Button>
              </DialogClose>
              <Button variant="destructive" onClick={handleConfirmDelete} disabled={deletePaymentMutation.isPending} data-testid="button-confirm-delete">
                {deletePaymentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : t("delete")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}


import { Layout } from "@/components/Layout";
import { usePayments } from "@/hooks/use-payments";
import { useStores } from "@/hooks/use-stores";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Printer, Search, FileText, ExternalLink, Image as ImageIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import waqfLogo from "@assets/Logo_Elobied_Waqf2_1768848328353.png";

export default function Payments() {
  const { t, i18n } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const { data: payments, isLoading } = usePayments();
  const { data: stores } = useStores();

  const filteredPayments = payments?.filter(p => {
    const store = stores?.find(s => s.id === p.storeId);
    const searchStr = `${store?.name} ${store?.tenantName} ${p.amount} ${p.month}`.toLowerCase();
    return searchStr.includes(searchTerm.toLowerCase());
  }) || [];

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
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("payments")}</h1>
            <p className="text-muted-foreground mt-1">{t("all_payments_history")}</p>
          </div>
          <div className="relative w-64">
            <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input 
              placeholder={t("search_payments")} 
              className="pl-8" 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        <div className="border border-border rounded-xl overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="text-center font-bold">{t("date")}</TableHead>
                <TableHead className="text-center font-bold">{t("store")}</TableHead>
                <TableHead className="text-center font-bold">{t("tenant")}</TableHead>
                <TableHead className="text-center font-bold">{t("period")}</TableHead>
                <TableHead className="text-center font-bold">{t("paid_amount")}</TableHead>
                <TableHead className="text-center font-bold">{t("method")}</TableHead>
                <TableHead className="text-center font-bold">{t("receipt")}</TableHead>
                <TableHead className="text-right font-bold">{t("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8">{t("loading")}</TableCell></TableRow>
              ) : filteredPayments.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8 text-muted-foreground">{t("no_records")}</TableCell></TableRow>
              ) : filteredPayments.map((payment) => {
                const store = stores?.find(s => s.id === payment.storeId);
                const paymentDate = payment.createdAt ? new Date(payment.createdAt) : new Date();
                return (
                  <TableRow key={payment.id} className="hover:bg-muted/30 transition-colors">
                    <TableCell className="text-center">{format(paymentDate, 'dd/MM/yyyy')}</TableCell>
                    <TableCell className="text-center font-medium">{store?.name}</TableCell>
                    <TableCell className="text-center">{store?.tenantName}</TableCell>
                    <TableCell className="text-center">{t(payment.month.toLowerCase())} {payment.year}</TableCell>
                    <TableCell className="text-center font-bold text-emerald-600">{Number(payment.amount).toLocaleString()}</TableCell>
                    <TableCell className="text-center">{t(payment.paymentMethod.toLowerCase().replace(/\s+/g, "_"))}</TableCell>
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
                      <Button variant="outline" size="sm" className="h-8" onClick={() => handlePrintReceipt(payment)}>
                        <Printer className="h-4 w-4 mr-2" /> {t("print_receipt")}
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    </Layout>
  );
}


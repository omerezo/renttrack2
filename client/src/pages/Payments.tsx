import { Layout } from "@/components/Layout";
import { usePayments } from "@/hooks/use-payments";
import { useStores } from "@/hooks/use-stores";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Printer, Search, FileText } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { format } from "date-fns";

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
            .amount-large { font-size: 1.5em; font-bold; text-align: center; margin: 20px 0; background: #f0f0f0; padding: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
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
          <div class="amount-large">
            ${Number(payment.amount).toLocaleString()}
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

        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("date")}</TableHead>
                  <TableHead>{t("store")}</TableHead>
                  <TableHead>{t("tenant")}</TableHead>
                  <TableHead>{t("period")}</TableHead>
                  <TableHead>{t("amount")}</TableHead>
                  <TableHead>{t("method")}</TableHead>
                  <TableHead className="text-right">{t("actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8">{t("loading")}</TableCell></TableRow>
                ) : filteredPayments.length === 0 ? (
                  <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">{t("no_records")}</TableCell></TableRow>
                ) : filteredPayments.map((payment) => {
                  const store = stores?.find(s => s.id === payment.storeId);
                  const paymentDate = payment.createdAt ? new Date(payment.createdAt) : new Date();
                  return (
                    <TableRow key={payment.id}>
                      <TableCell>{format(paymentDate, 'dd/MM/yyyy')}</TableCell>
                      <TableCell className="font-medium">{store?.name}</TableCell>
                      <TableCell>{store?.tenantName}</TableCell>
                      <TableCell>{t(payment.month.toLowerCase())} {payment.year}</TableCell>
                      <TableCell className="font-bold">{Number(payment.amount).toLocaleString()}</TableCell>
                      <TableCell>{t(payment.paymentMethod.toLowerCase().replace(/\s+/g, "_"))}</TableCell>
                      <TableCell className="text-right">
                        <Button variant="outline" size="sm" onClick={() => handlePrintReceipt(payment)}>
                          <Printer className="h-4 w-4 mr-2" /> {t("print_receipt")}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}

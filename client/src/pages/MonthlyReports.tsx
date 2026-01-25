import { Layout } from "@/components/Layout";
import { usePayments } from "@/hooks/use-payments";
import { useStores } from "@/hooks/use-stores";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { CheckCircle2, Download, FileSpreadsheet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { exportToCSV } from "@/lib/exportUtils";
import { useToast } from "@/hooks/use-toast";
import waqfLogo from "@assets/Logo_Elobied_Waqf2_1768848328353.png";

export default function MonthlyReports() {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState<string>(new Date().toLocaleString('en-US', { month: 'long' }));
  const [year, setYear] = useState<string>(new Date().getFullYear().toString());
  
  const { data: stores } = useStores();
  const { data: payments } = usePayments({ month, year });
  const { toast } = useToast();
  
  const activeStores = stores?.filter(s => s.isActive) || [];

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Compute status map
  const storePaymentAggregation = new Map<number, { totalPaid: number, methods: Set<string>, lastRentAtTime?: string }>();
  payments?.forEach(p => {
    const current = storePaymentAggregation.get(p.storeId) || { totalPaid: 0, methods: new Set<string>() };
    current.totalPaid += Number(p.amount);
    current.methods.add(p.paymentMethod);
    if (p.rentAtTime) current.lastRentAtTime = p.rentAtTime;
    storePaymentAggregation.set(p.storeId, current);
  });

  const totalCollected = payments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;
  const totalExpected = activeStores?.reduce((sum, s) => sum + Number(s.monthlyRent), 0) || 0;
  const totalRemaining = Math.max(0, totalExpected - totalCollected);
  const collectionRate = totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0;

  const handlePrint = () => {
    // Add print class to body before printing
    document.body.classList.add('printing');
    window.print();
    // Remove after printing
    setTimeout(() => {
      document.body.classList.remove('printing');
    }, 100);
  };

  const handleExportCSV = () => {
    if (!activeStores || activeStores.length === 0) {
      toast({ title: t("no_data_export"), variant: "destructive" });
      return;
    }

    const exportData = activeStores.map(store => {
      const aggregation = storePaymentAggregation.get(store.id);
      const isPaid = !!aggregation;
      const paidAmount = aggregation?.totalPaid || 0;
      const expectedAmount = aggregation?.lastRentAtTime ? Number(aggregation.lastRentAtTime) : Number(store.monthlyRent);
      const remainingAmount = Math.max(0, expectedAmount - paidAmount);
      const isPartial = isPaid && paidAmount < expectedAmount;
      const status = isPaid ? (isPartial ? t("partial") : t("paid")) : t("unpaid");
      const methods = isPaid ? Array.from(aggregation!.methods).map(m => t(m.toLowerCase().replace(/\s+/g, "_"))).join(', ') : "-";

      return {
        storeName: store.name,
        tenantName: store.tenantName,
        expectedRent: expectedAmount,
        paidAmount: isPaid ? paidAmount : 0,
        remainingAmount,
        status,
        paymentMethod: methods
      };
    });

    const headers = [
      { key: 'storeName', label: t('stores') },
      { key: 'tenantName', label: t('tenant') },
      { key: 'expectedRent', label: t('expected_rent') },
      { key: 'paidAmount', label: t('paid_amount') },
      { key: 'remainingAmount', label: t('remaining_amount') },
      { key: 'status', label: t('status') },
      { key: 'paymentMethod', label: t('method') }
    ];

    exportToCSV(exportData, `monthly_report_${month}_${year}`, headers);
    toast({ title: t("export_success") });
  };

  return (
    <Layout>
      <div className="space-y-6 print:m-0 print:p-0">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 print:hidden">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("monthly_report")}</h1>
            <p className="text-muted-foreground mt-1">{t("detailed_breakdown")} {t(month.toLowerCase())} {year}</p>
          </div>
          <div className="flex gap-2">
            <Select value={month} onValueChange={setMonth}>
              <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {months.map(m => (
                  <SelectItem key={m} value={m}>{t(m.toLowerCase())}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
                <SelectItem value="2026">2026</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={handleExportCSV} data-testid="button-export-monthly-report">
              <FileSpreadsheet className="mr-2 h-4 w-4" /> {t("export_csv")}
            </Button>
            <Button variant="outline" onClick={handlePrint}>
              <Download className="mr-2 h-4 w-4" /> {t("export_pdf")}
            </Button>
          </div>
        </div>

        {/* This header only shows during print */}
        <div className="print-header" style={{ display: 'none' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '1px solid #ccc' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.75rem' }}>
              <img src={waqfLogo} alt="Waqf Logo" style={{ height: '64px', width: 'auto' }} />
            </div>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>{t("app_title")}</h1>
            <h2 style={{ fontSize: '1.25rem', margin: '0.5rem 0' }}>{t("monthly_report")} - {t(month.toLowerCase())} {year}</h2>
            <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.5rem' }}>
              {t("printed_on")}: {new Date().toLocaleString(i18n.language === 'ar' ? 'ar-SD' : 'en-US')}
            </p>
          </div>
        </div>

        {/* Summary Banner */}
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-6 grid grid-cols-4 gap-4 print:border-none print:bg-white print:p-0 print:mb-8">
          <div>
            <p className="text-sm font-medium text-muted-foreground print:text-black">{t("total_collected")}</p>
            <p className="text-2xl font-bold text-primary print:text-black">{totalCollected.toLocaleString()}</p>
          </div>
          <div>
             <p className="text-sm font-medium text-muted-foreground print:text-black">{t("remaining_amount")}</p>
             <p className="text-2xl font-bold text-rose-600 print:text-black">{totalRemaining.toLocaleString()}</p>
          </div>
          <div>
             <p className="text-sm font-medium text-muted-foreground print:text-black">{t("expected_revenue")}</p>
             <p className="text-2xl font-bold text-foreground print:text-black">{totalExpected.toLocaleString()}</p>
          </div>
          <div>
             <p className="text-sm font-medium text-muted-foreground print:text-black">{t("collection_rate")}</p>
             <div className="flex items-center gap-2">
               <p className="text-2xl font-bold text-foreground print:text-black">{collectionRate.toFixed(1)}%</p>
               {collectionRate >= 100 ? <CheckCircle2 className="text-emerald-500 print:hidden" /> : <div className="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full print:bg-transparent print:p-0 print:text-black">{t("pending")}</div>}
             </div>
          </div>
        </div>

        <div className="border border-border rounded-xl overflow-hidden shadow-sm print:border print:border-gray-300 print:shadow-none print:rounded-none">
          <Table className="print:text-sm">
            <TableHeader>
              <TableRow className="bg-muted/50 print:bg-white">
                <TableHead className="text-center print:text-black print:font-bold">{t("stores")}</TableHead>
                <TableHead className="text-center print:text-black print:font-bold">{t("tenant")}</TableHead>
                <TableHead className="text-center print:text-black print:font-bold">{t("expected_rent")}</TableHead>
                <TableHead className="text-center print:text-black print:font-bold">{t("paid_amount")}</TableHead>
                <TableHead className="text-center print:text-black print:font-bold">{t("remaining_amount")}</TableHead>
                <TableHead className="text-center print:text-black print:font-bold">{t("status")}</TableHead>
                <TableHead className="text-center print:text-black print:font-bold">{t("method")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeStores?.map(store => {
                const aggregation = storePaymentAggregation.get(store.id);
                const isPaid = !!aggregation;
                const paidAmount = aggregation?.totalPaid || 0;
                // Use snapshot rent if available, otherwise current store rent
                const expectedAmount = aggregation?.lastRentAtTime ? Number(aggregation.lastRentAtTime) : Number(store.monthlyRent);
                const remainingAmount = Math.max(0, expectedAmount - paidAmount);
                const isPartial = isPaid && paidAmount < expectedAmount;

                return (
                  <TableRow key={store.id} className={cn(!isPaid ? "bg-red-50/30" : "", "print:bg-transparent")}>
                    <TableCell className="text-center font-medium print:text-black">{store.name}</TableCell>
                    <TableCell className="text-center print:text-black">{store.tenantName}</TableCell>
                    <TableCell className="text-center print:text-black">{expectedAmount.toLocaleString()}</TableCell>
                    <TableCell className={cn("text-center", isPaid ? "font-semibold" : "text-muted-foreground", "print:text-black")}>
                      {isPaid ? paidAmount.toLocaleString() : "-"}
                    </TableCell>
                    <TableCell className="text-center print:text-black">
                      {remainingAmount > 0 ? remainingAmount.toLocaleString() : "0"}
                    </TableCell>
                    <TableCell className="text-center">
                      {isPaid ? (
                        <Badge variant={isPartial ? "secondary" : "default"} className={cn(isPartial ? "bg-yellow-100 text-yellow-800" : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200", "print:bg-transparent print:p-0 print:text-black print:border-none")}>
                          {isPartial ? t("partial") : t("paid")}
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="bg-rose-100 text-rose-800 hover:bg-rose-200 border-none print:bg-transparent print:p-0 print:text-black">{t("unpaid")}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-center text-sm text-muted-foreground print:text-black">
                      {isPaid ? Array.from(aggregation.methods).map(m => t(m.toLowerCase().replace(/\s+/g, "_"))).join(', ') : "-"}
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

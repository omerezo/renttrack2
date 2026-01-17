import { Layout } from "@/components/Layout";
import { usePayments } from "@/hooks/use-payments";
import { useStores } from "@/hooks/use-stores";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { CheckCircle2, Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export default function MonthlyReports() {
  const { t, i18n } = useTranslation();
  const [month, setMonth] = useState<string>(new Date().toLocaleString('en-US', { month: 'long' }));
  const [year, setYear] = useState<string>(new Date().getFullYear().toString());
  
  const { data: stores } = useStores();
  const { data: payments } = usePayments({ month, year });

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Compute status map
  const paymentMap = new Map();
  payments?.forEach(p => {
    paymentMap.set(p.storeId, p);
  });

  const totalCollected = payments?.reduce((sum, p) => sum + Number(p.amount), 0) || 0;
  const totalExpected = stores?.reduce((sum, s) => sum + Number(s.monthlyRent), 0) || 0;
  const collectionRate = totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0;

  const exportToPDF = () => {
    const doc = new jsPDF();
    const isRtl = i18n.language === 'ar';
    
    // Header
    doc.setFontSize(18);
    doc.text(t("monthly_report"), 105, 15, { align: 'center' });
    doc.setFontSize(12);
    doc.text(`${t("month")}: ${t(month.toLowerCase())} ${year}`, 105, 22, { align: 'center' });

    // Summary
    doc.setFontSize(10);
    doc.text(`${t("total_collected")}: $${totalCollected.toLocaleString()}`, 20, 35);
    doc.text(`${t("expected_revenue")}: $${totalExpected.toLocaleString()}`, 20, 42);
    doc.text(`${t("collection_rate")}: ${collectionRate.toFixed(1)}%`, 20, 49);

    const tableData = stores?.map(store => {
      const p = paymentMap.get(store.id);
      return [
        store.name,
        store.tenantName,
        `$${Number(store.monthlyRent).toLocaleString()}`,
        p ? `$${Number(p.amount).toLocaleString()}` : "-",
        p ? (Number(p.amount) < Number(store.monthlyRent) ? t("partial") : t("paid")) : t("unpaid"),
        p?.paymentMethod || "-"
      ];
    }) || [];

    autoTable(doc, {
      startY: 55,
      head: [[t("stores"), t("tenant"), t("expected_rent"), t("paid_amount"), t("status"), t("method")]],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246] }
    });

    doc.save(`Report_${month}_${year}.pdf`);
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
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
            <Button variant="outline" onClick={exportToPDF}>
              <Download className="mr-2 h-4 w-4" /> {t("export_pdf")}
            </Button>
          </div>
        </div>

        {/* Summary Banner */}
        <div className="bg-primary/5 border border-primary/20 rounded-xl p-6 grid grid-cols-3 gap-8">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{t("total_collected")}</p>
            <p className="text-2xl font-bold text-primary">${totalCollected.toLocaleString()}</p>
          </div>
          <div>
             <p className="text-sm font-medium text-muted-foreground">{t("expected_revenue")}</p>
             <p className="text-2xl font-bold text-foreground">${totalExpected.toLocaleString()}</p>
          </div>
          <div>
             <p className="text-sm font-medium text-muted-foreground">{t("collection_rate")}</p>
             <div className="flex items-center gap-2">
               <p className="text-2xl font-bold text-foreground">{collectionRate.toFixed(1)}%</p>
               {collectionRate >= 100 ? <CheckCircle2 className="text-emerald-500" /> : <div className="text-xs px-2 py-1 bg-yellow-100 text-yellow-700 rounded-full">{t("pending")}</div>}
             </div>
          </div>
        </div>

        <div className="border border-border rounded-xl overflow-hidden shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>{t("stores")}</TableHead>
                <TableHead>{t("tenant")}</TableHead>
                <TableHead>{t("expected_rent")}</TableHead>
                <TableHead>{t("paid_amount")}</TableHead>
                <TableHead>{t("status")}</TableHead>
                <TableHead>{t("method")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {stores?.map(store => {
                const payment = paymentMap.get(store.id);
                const isPaid = !!payment;
                const isPartial = isPaid && Number(payment.amount) < Number(store.monthlyRent);

                return (
                  <TableRow key={store.id} className={!isPaid ? "bg-red-50/30" : ""}>
                    <TableCell className="font-medium">{store.name}</TableCell>
                    <TableCell>{store.tenantName}</TableCell>
                    <TableCell>${Number(store.monthlyRent).toLocaleString()}</TableCell>
                    <TableCell className={isPaid ? "font-semibold" : "text-muted-foreground"}>
                      {isPaid ? `$${Number(payment.amount).toLocaleString()}` : "-"}
                    </TableCell>
                    <TableCell>
                      {isPaid ? (
                        <Badge variant={isPartial ? "secondary" : "default"} className={isPartial ? "bg-yellow-100 text-yellow-800" : "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"}>
                          {isPartial ? t("partial") : t("paid")}
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="bg-rose-100 text-rose-800 hover:bg-rose-200 border-none">{t("unpaid")}</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {isPaid ? t(payment.paymentMethod.toLowerCase().replace(" ", "_")) : "-"}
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

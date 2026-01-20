import { Layout } from "@/components/Layout";
import { useShareholders } from "@/hooks/use-shareholders";
import { useDistributions, useCreateDistribution } from "@/hooks/use-distributions";
import { useDashboardStats } from "@/hooks/use-stats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Calculator, Download, FileSpreadsheet } from "lucide-react";
import { useTranslation } from "react-i18next";
import { exportToCSV } from "@/lib/exportUtils";
import { useQuery } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { api } from "@shared/routes";
import waqfLogo from "@assets/Logo_Elobied_Waqf2_1768848328353.png";

export default function Distributions() {
  const { t, i18n } = useTranslation();
  const { data: distributions } = useDistributions();
  const { mutate: createDistribution, isPending: saving } = useCreateDistribution();
  const { toast } = useToast();
  
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toLocaleString('en-US', { month: 'long' }));
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [manualAmount, setManualAmount] = useState<string>("");
  const [showCalculator, setShowCalculator] = useState(false);
  
  const { data: monthStats } = useQuery<any>({
    queryKey: ["/api/stats/dashboard", { month: selectedMonth, year: selectedYear }],
    queryFn: async () => {
      const res = await fetch(`/api/stats/dashboard?month=${selectedMonth}&year=${selectedYear}`);
      if (!res.ok) throw new Error("Failed to fetch stats");
      const data = await res.json();
      console.log('Month stats fetched:', data);
      return data;
    }
  });

  const months = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
  
  const years = Array.from({ length: 10 }, (_, i) => (new Date().getFullYear() - 5 + i).toString());

  const totalToDistribute = manualAmount ? Number(manualAmount) : (monthStats?.totalCollectedThisMonth || 0);

  const STAKEHOLDERS_CONFIG = [
    { name: "رعاية الوقف", percentage: 5 },
    { name: "ابراهيم محمد حسن", percentage: 7.059970238 },
    { name: "عبدالرحمن محمد حسن", percentage: 7.059970238 },
    { name: "النور محمد حسن", percentage: 7.059970238 },
    { name: "صالح محمد حسن", percentage: 7.059970238 },
    { name: "زيادة محمد حسن", percentage: 7.059970238 },
    { name: "زينب محمد حسن", percentage: 3.529985119 },
    { name: "امنة محمد حسن", percentage: 3.529985119 },
    { name: "عائشة محمد حسن", percentage: 3.529985119 },
    { name: "نور محمد حسن", percentage: 3.529985119 },
    { name: "صالح حسن سوارالدهب", percentage: 2.009702381 },
    { name: "جارة حسن سوارالدهب", percentage: 1.00485119 },
    { name: "مريم حسن سوارالدهب", percentage: 1.00485119 },
    { name: "بتول حجازي", percentage: 0.2512127976 },
    { name: "شمس الدين سيدأحمد", percentage: 0.9272395833 },
    { name: "محمد زيادة", percentage: 0.3386071429 },
    { name: "بابكر زيادة", percentage: 0.3386071429 },
    { name: "علوية", percentage: 0.1693035714 },
    { name: "وقف المسجد الإسلامي", percentage: 19.76791667 },
    { name: "وقف مسجد الأبيض", percentage: 14.8259375 },
    { name: "وقف مسجد ود نباوي", percentage: 4.941979167 }
  ];

  const handleCalculate = () => {
    const distributionData = STAKEHOLDERS_CONFIG.map(s => ({
      name: s.name,
      percentage: s.percentage,
      amount: totalToDistribute * (s.percentage / 100)
    }));
    
    createDistribution({
      month: selectedMonth,
      year: selectedYear,
      totalCollected: totalToDistribute.toString(),
      distributionData: distributionData,
    }, {
      onSuccess: () => {
        toast({ title: t("success"), description: "Distribution calculated and recorded" });
        queryClient.invalidateQueries({ queryKey: [api.expenses.list.path] });
        setManualAmount("");
        setShowCalculator(false);
      }
    });
  };

  const handlePrintCalculated = (month: string, year: number, total: number) => {
    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("distribution_report")}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&display=swap');
            body { 
              font-family: ${isArabic ? "'Cairo', sans-serif" : "sans-serif"}; 
              padding: 40px; 
              direction: ${isArabic ? 'rtl' : 'ltr'}; 
              text-align: ${isArabic ? 'right' : 'left'};
              max-width: 800px;
              margin: 0 auto;
              color: #333;
            }
            .header { text-align: center; border-bottom: 2px solid #333; margin-bottom: 30px; padding-bottom: 20px; }
            .header h1 { margin: 0; font-size: 24px; }
            .header h2 { margin: 10px 0 0; font-size: 18px; color: #666; }
            .report-info { margin-bottom: 20px; font-weight: bold; font-size: 1.1em; display: flex; justify-content: space-between; }
            .grid { border: 1px solid #eee; }
            .item { 
              display: flex; 
              justify-content: space-between; 
              padding: 8px 15px; 
              border-bottom: 1px solid #eee;
              gap: 10px;
            }
            .item:last-child { border-bottom: none; }
            .item:nth-child(even) { background-color: #f9f9f9; }
            .item span:first-child { flex: 1; }
            .item span:last-child { font-weight: bold; min-width: 100px; text-align: ${isArabic ? 'left' : 'right'}; }
            .total { 
              font-size: 1.4em; 
              font-weight: bold; 
              margin-top: 20px; 
              padding: 10px 15px;
              background-color: #eee;
              display: flex;
              justify-content: space-between;
            }
            .timestamp { font-size: 0.8em; color: #999; margin-top: 40px; text-align: center; border-top: 1px solid #eee; padding-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <img src="${waqfLogo}" alt="Logo" style="height: 60px; margin: 0 auto 10px auto; display: block;" />
            <h1>${t("app_title")}</h1>
            <h2>${t("distribution_report")} - ${t(month.toLowerCase())} ${year}</h2>
          </div>
          <div class="report-info">
             <span>${t("month")}: ${t(month.toLowerCase())}</span>
             <span>${t("year")}: ${year}</span>
          </div>
          <div class="grid">
            ${STAKEHOLDERS_CONFIG.map(s => `
              <div class="item">
                <span>${s.name} (${s.percentage.toFixed(2)}%)</span>
                <span>${(total * (s.percentage/100)).toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
          <div class="total">
            <span>${t("total_distributed")}</span>
            <span>${total.toLocaleString()}</span>
          </div>
          <div class="timestamp">${t("printed_on")}: ${timestamp}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => {
      printWindow.print();
    }, 500);
  };

  const handlePrintAnnual = () => {
    const yearDistributions = distributions?.filter(d => d.year === selectedYear) || [];
    const yearlyBreakdown: Record<string, { amount: number, percentage: number }> = {};
    STAKEHOLDERS_CONFIG.forEach(s => {
      yearlyBreakdown[s.name] = { amount: 0, percentage: s.percentage };
    });

    if (yearDistributions.length > 0) {
      yearDistributions.forEach(d => {
        const data = Array.isArray(d.distributionData) ? d.distributionData : [];
        data.forEach((item: any) => {
          if (yearlyBreakdown[item.name]) {
            yearlyBreakdown[item.name].amount += Number(item.amount);
          }
        });
      });
    }

    const totalYearly = Object.values(yearlyBreakdown).reduce((sum, d) => sum + d.amount, 0);
    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("annual_distribution_report")}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;700&display=swap');
            body { font-family: ${isArabic ? "'Cairo', sans-serif" : "sans-serif"}; padding: 40px; direction: ${isArabic ? 'rtl' : 'ltr'}; text-align: ${isArabic ? 'right' : 'left'}; max-width: 800px; margin: 0 auto; }
            .header { text-align: center; border-bottom: 2px solid #333; margin-bottom: 30px; padding-bottom: 20px; }
            .report-info { margin-bottom: 20px; font-weight: bold; font-size: 1.1em; display: flex; justify-content: space-between; }
            .grid { border: 1px solid #eee; }
            .item { display: flex; justify-content: space-between; padding: 8px 15px; border-bottom: 1px solid #eee; gap: 10px; }
            .item:last-child { border-bottom: none; }
            .item:nth-child(even) { background-color: #f9f9f9; }
            .total { font-size: 1.4em; font-weight: bold; margin-top: 20px; padding: 10px 15px; background-color: #eee; display: flex; justify-content: space-between; }
            .timestamp { font-size: 0.8em; color: #999; margin-top: 40px; text-align: center; border-top: 1px solid #eee; padding-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header"><img src="${waqfLogo}" alt="Logo" style="height: 60px; margin: 0 auto 10px auto; display: block;" /><h1>${t("app_title")}</h1><h2>${t("annual_distribution_report")} - ${selectedYear}</h2></div>
          <div class="report-info"><span>${t("year")}: ${selectedYear}</span></div>
          <div class="grid">${Object.entries(yearlyBreakdown).map(([name, data]) => `<div class="item"><span>${name} (${data.percentage.toFixed(2)}%)</span><span>${data.amount.toLocaleString()}</span></div>`).join('')}</div>
          <div class="total"><span>${t("total_distributed")}</span><span>${totalYearly.toLocaleString()}</span></div>
          <div class="timestamp">${t("printed_on")}: ${timestamp}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
  };

  const handleExportCSV = () => {
    const exportData = STAKEHOLDERS_CONFIG.map(s => ({
      name: s.name,
      percentage: s.percentage.toFixed(2) + '%',
      amount: (totalToDistribute * (s.percentage / 100)).toFixed(2)
    }));

    const headers = [
      { key: 'name', label: t('shareholder') },
      { key: 'percentage', label: t('percentage') },
      { key: 'amount', label: t('amount') }
    ];

    exportToCSV(exportData, `distribution_${selectedMonth}_${selectedYear}`, headers);
    toast({ title: t("export_success") });
  };

  const handleExportAnnualCSV = () => {
    const yearDistributions = distributions?.filter(d => d.year === selectedYear) || [];
    const yearlyBreakdown: Record<string, { amount: number, percentage: number }> = {};
    STAKEHOLDERS_CONFIG.forEach(s => {
      yearlyBreakdown[s.name] = { amount: 0, percentage: s.percentage };
    });

    if (yearDistributions.length > 0) {
      yearDistributions.forEach(d => {
        const data = Array.isArray(d.distributionData) ? d.distributionData : [];
        data.forEach((item: any) => {
          if (yearlyBreakdown[item.name]) {
            yearlyBreakdown[item.name].amount += Number(item.amount);
          }
        });
      });
    }

    const exportData = Object.entries(yearlyBreakdown).map(([name, data]) => ({
      name,
      percentage: data.percentage.toFixed(2) + '%',
      amount: data.amount.toFixed(2)
    }));

    const headers = [
      { key: 'name', label: t('shareholder') },
      { key: 'percentage', label: t('percentage') },
      { key: 'amount', label: t('amount') }
    ];

    exportToCSV(exportData, `annual_distribution_${selectedYear}`, headers);
    toast({ title: t("export_success") });
  };

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("distribution")}</h1>
            <p className="text-muted-foreground mt-1">{t("distributions_desc")}</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={() => setShowCalculator(true)} size="lg">
              <Calculator className="mr-2 h-4 w-4" /> {t("calculate_new")}
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>{t("current_month_distribution")}</CardTitle>
              <p className="text-sm text-muted-foreground">{t(selectedMonth.toLowerCase())} {selectedYear}</p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-primary">{totalToDistribute.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground">{t("total_to_distribute")}</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {STAKEHOLDERS_CONFIG.map((s, idx) => (
                <div key={idx} className="flex justify-between items-center p-3 rounded-lg border border-border/50 bg-muted/30">
                  <div className="flex flex-col">
                    <span className="font-arabic font-medium text-sm">{s.name}</span>
                    <span className="text-[10px] text-muted-foreground">{s.percentage.toFixed(2)}%</span>
                  </div>
                  <span className="font-bold text-sm">{(totalToDistribute * (s.percentage/100)).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>{t("reports")}</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-4 items-end">
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("month")}</label>
                <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                  <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {months.map(m => <SelectItem key={m} value={m}>{t(m.toLowerCase())}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("year")}</label>
                <Select value={selectedYear.toString()} onValueChange={(v) => setSelectedYear(Number(v))}>
                  <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {years.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" onClick={handleExportCSV} data-testid="button-export-distribution-csv">
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> {t("export_csv")}
                </Button>
                <Button variant="outline" onClick={() => handlePrintCalculated(selectedMonth, selectedYear, totalToDistribute)}>
                  <Download className="mr-2 h-4 w-4" /> {t("print_monthly")}
                </Button>
                <Button variant="outline" onClick={handleExportAnnualCSV} data-testid="button-export-annual-csv">
                  <FileSpreadsheet className="mr-2 h-4 w-4" /> {t("annual_csv")}
                </Button>
                <Button variant="outline" onClick={handlePrintAnnual}>
                  <Download className="mr-2 h-4 w-4" /> {t("print_annual")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Dialog open={showCalculator} onOpenChange={setShowCalculator}>
          <DialogContent className="sm:max-w-[600px]">
             <div className="space-y-6">
               <h2 className="text-xl font-bold">{t("new_distribution")}</h2>
               <div className="grid grid-cols-2 gap-4">
                 <div className="space-y-2">
                   <label className="text-sm font-medium">{t("manual_amount")} ({t("optional")})</label>
                   <Input type="number" value={manualAmount} onChange={e => setManualAmount(e.target.value)} placeholder={monthStats?.totalCollectedThisMonth?.toString()} />
                 </div>
                 <div className="space-y-2">
                   <label className="text-sm font-medium">{t("month")}</label>
                   <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                     <SelectTrigger className="w-full font-arabic"><SelectValue /></SelectTrigger>
                     <SelectContent>{months.map(m => <SelectItem key={m} value={m} className="font-arabic">{t(m.toLowerCase())}</SelectItem>)}</SelectContent>
                   </Select>
                 </div>
               </div>
               <div className="bg-muted p-4 rounded-lg flex justify-between items-center">
                 <span className="font-medium">{t("total_to_distribute")}</span>
                 <span className="text-2xl font-bold font-display">{totalToDistribute.toLocaleString()}</span>
               </div>
               <div className="flex gap-2">
                 <Button variant="outline" className="flex-1" onClick={() => handlePrintCalculated(selectedMonth, selectedYear, totalToDistribute)}>
                   <Download className="mr-2 h-4 w-4" /> {t("export_pdf")}
                 </Button>
                 <Button className="flex-1" onClick={handleCalculate} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : t("confirm_save")}</Button>
               </div>
             </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

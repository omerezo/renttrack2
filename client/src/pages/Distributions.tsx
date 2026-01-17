import { Layout } from "@/components/Layout";
import { useShareholders } from "@/hooks/use-shareholders";
import { useDistributions, useCreateDistribution } from "@/hooks/use-distributions";
import { useDashboardStats } from "@/hooks/use-stats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Calculator, Download } from "lucide-react";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function Distributions() {
  const { t, i18n } = useTranslation();
  const { data: shareholders } = useShareholders();
  const { data: distributions } = useDistributions();
  const { data: stats } = useDashboardStats();
  const { mutate: createDistribution, isPending: saving } = useCreateDistribution();
  const { toast } = useToast();
  
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toLocaleString('en-US', { month: 'long' }));
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [manualAmount, setManualAmount] = useState<string>("");
  const [showCalculator, setShowCalculator] = useState(false);
  
  const [reportMonth, setReportMonth] = useState<string>(new Date().toLocaleString('en-US', { month: 'long' }));
  const [reportYear, setReportYear] = useState<string>(new Date().getFullYear().toString());

  const months = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];
  
  const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - 2 + i).toString());

  const totalToDistribute = manualAmount ? Number(manualAmount) : (stats?.totalCollectedThisMonth || 0);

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
    { name: "وقف المركز االسالمي", percentage: 19.76791667 },
    { name: "وقف مسجد االبيض", percentage: 14.8259375 },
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
        toast({ title: t("success"), description: "Distribution calculated" });
        setManualAmount("");
      }
    });
  };

  const handlePrintCalculated = () => {
    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("distribution_report")}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; direction: ${isArabic ? 'rtl' : 'ltr'}; }
            .header { text-align: center; border-bottom: 1px solid #ccc; margin-bottom: 20px; padding-bottom: 10px; }
            .grid { display: grid; grid-template-cols: 1fr 1fr; gap: 10px; }
            .item { display: flex; justify-content: space-between; padding: 5px; border-bottom: 1px solid #eee; }
            .total { font-size: 1.2em; font-weight: bold; margin-top: 10px; }
            .timestamp { font-size: 0.8em; color: #666; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${t("app_title")}</h1>
            <h2>${t("distribution_report")} - ${t(selectedMonth.toLowerCase())} ${selectedYear}</h2>
          </div>
          <div class="total">${t("total_to_distribute")}: ${totalToDistribute.toLocaleString()}</div>
          <div class="grid">
            ${STAKEHOLDERS_CONFIG.map(s => `
              <div class="item">
                <span>${s.name} (${s.percentage.toFixed(2)}%)</span>
                <span>${(totalToDistribute * (s.percentage/100)).toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
          <div class="timestamp">${t("printed_on")}: ${timestamp}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const handlePrintMonthlyReport = () => {
    if (!distributions || distributions.length === 0) {
      toast({ title: t("error"), description: t("no_records"), variant: "destructive" });
      return;
    }
    
    const dist = distributions.find(d => d.month === reportMonth && d.year.toString() === reportYear);
    if (!dist) {
      toast({ title: t("error"), description: t("no_records"), variant: "destructive" });
      return;
    }
    handlePrintHistory(dist);
  };

  const handlePrintHistory = (d: any) => {
    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("distribution_report")}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; direction: ${isArabic ? 'rtl' : 'ltr'}; }
            .header { text-align: center; border-bottom: 1px solid #ccc; margin-bottom: 20px; padding-bottom: 10px; }
            .grid { display: grid; grid-template-cols: 1fr 1fr; gap: 10px; }
            .item { display: flex; justify-content: space-between; padding: 5px; border-bottom: 1px solid #eee; }
            .total { font-size: 1.2em; font-weight: bold; margin-top: 10px; }
            .timestamp { font-size: 0.8em; color: #666; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${t("app_title")}</h1>
            <h2>${t("distribution_report")} - ${t(d.month.toLowerCase())} ${d.year}</h2>
          </div>
          <div class="total">${t("total_distributed")}: ${Number(d.totalCollected).toLocaleString()}</div>
          <div class="grid">
            ${(d.distributionData as any[]).map(s => `
              <div class="item">
                <span>${s.name} (${Number(s.percentage).toFixed(2)}%)</span>
                <span>${Number(s.amount).toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
          <div class="timestamp">${t("printed_on")}: ${timestamp}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  const handlePrintAnnual = () => {
    if (!distributions || distributions.length === 0) {
      toast({ title: t("error"), description: t("no_records"), variant: "destructive" });
      return;
    }
    
    const yearInt = parseInt(reportYear);
    const yearDistributions = distributions.filter(d => d.year === yearInt);
    
    if (yearDistributions.length === 0) {
      toast({ title: t("error"), description: t("no_records"), variant: "destructive" });
      return;
    }

    const totalYearly = yearDistributions.reduce((sum, d) => sum + Number(d.totalCollected), 0);
    
    const yearlyBreakdown: Record<string, { amount: number, percentage: number }> = {};
    yearDistributions.forEach(d => {
      const data = Array.isArray(d.distributionData) ? d.distributionData : [];
      data.forEach((item: any) => {
        if (!yearlyBreakdown[item.name]) {
          yearlyBreakdown[item.name] = { amount: 0, percentage: Number(item.percentage) };
        }
        yearlyBreakdown[item.name].amount += Number(item.amount);
      });
    });

    const isArabic = i18n.language === 'ar';
    const timestamp = new Date().toLocaleString(isArabic ? 'ar-SD' : 'en-US');

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    printWindow.document.write(`
      <html>
        <head>
          <title>${t("annual_distribution_report")}</title>
          <style>
            body { font-family: sans-serif; padding: 20px; direction: ${isArabic ? 'rtl' : 'ltr'}; }
            .header { text-align: center; border-bottom: 1px solid #ccc; margin-bottom: 20px; padding-bottom: 10px; }
            .grid { display: grid; grid-template-cols: 1fr 1fr; gap: 10px; }
            .item { display: flex; justify-content: space-between; padding: 5px; border-bottom: 1px solid #eee; }
            .total { font-size: 1.2em; font-weight: bold; margin-top: 10px; }
            .timestamp { font-size: 0.8em; color: #666; margin-top: 20px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>${t("app_title")}</h1>
            <h2>${t("annual_distribution_report")} - ${reportYear}</h2>
          </div>
          <div class="total">${t("total_distributed")}: ${totalYearly.toLocaleString()}</div>
          <div class="grid">
            ${Object.entries(yearlyBreakdown).map(([name, data]) => `
              <div class="item">
                <span>${name} (${data.percentage.toFixed(2)}%)</span>
                <span>${data.amount.toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
          <div class="timestamp">${t("printed_on")}: ${timestamp}</div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  };

  return (
    <Layout>
      <div className="space-y-8 print:m-0 print:p-0">
        <div className="flex justify-between items-center print:hidden">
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

        {/* Current Month Distribution View */}
        <Card className="print:border-none print:shadow-none">
          <CardHeader className="flex flex-row items-center justify-between print:pb-2">
            <div>
              <CardTitle>{t("current_month_distribution")}</CardTitle>
              <p className="text-sm text-muted-foreground print:hidden">{t(selectedMonth.toLowerCase())} {selectedYear}</p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-primary print:text-black">{totalToDistribute.toLocaleString()}</div>
              <p className="text-xs text-muted-foreground print:text-black">{t("total_to_distribute")}</p>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-2 print:gap-2">
              {STAKEHOLDERS_CONFIG.map((s, idx) => (
                <div key={idx} className="flex justify-between items-center p-3 rounded-lg border border-border/50 bg-muted/30 print:bg-transparent print:border-b print:rounded-none print:p-1">
                  <div className="flex flex-col">
                    <span className="font-arabic font-medium text-sm print:text-xs">{s.name}</span>
                    <span className="text-[10px] text-muted-foreground print:text-[8px]">{s.percentage.toFixed(2)}%</span>
                  </div>
                  <span className="font-bold text-sm print:text-xs">{(totalToDistribute * (s.percentage/100)).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Print Reports Section */}
        <Card className="print:hidden">
          <CardHeader>
            <CardTitle>{t("reports")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-4 items-end">
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("month")}</label>
                <Select value={reportMonth} onValueChange={setReportMonth}>
                  <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {months.map(m => (
                      <SelectItem key={m} value={m}>{t(m.toLowerCase())}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">{t("year")}</label>
                <Select value={reportYear} onValueChange={setReportYear}>
                  <SelectTrigger className="w-[100px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {years.map(y => (
                      <SelectItem key={y} value={y}>{y}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={handlePrintMonthlyReport}>
                  <Download className="mr-2 h-4 w-4" /> {t("print_monthly")}
                </Button>
                <Button variant="outline" onClick={handlePrintAnnual}>
                  <Download className="mr-2 h-4 w-4" /> {t("print_annual")}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Calculation Modal */}
        <Dialog open={showCalculator} onOpenChange={setShowCalculator}>
          <DialogContent className="sm:max-w-[600px]">
             <div className="space-y-6">
               <h2 className="text-xl font-bold">{t("new_distribution")}</h2>
               
               <div className="grid grid-cols-2 gap-4">
                 <div className="space-y-2">
                   <label className="text-sm font-medium">{t("manual_amount")} ({t("optional")})</label>
                   <Input 
                     type="number" 
                     placeholder={stats?.totalCollectedThisMonth?.toString()} 
                     value={manualAmount} 
                     onChange={e => setManualAmount(e.target.value)} 
                   />
                 </div>
                 <div className="space-y-2">
                   <label className="text-sm font-medium">{t("year")}</label>
                   <Input type="number" value={selectedYear} onChange={e => setSelectedYear(parseInt(e.target.value))} />
                 </div>
               </div>

               <div className="bg-muted p-4 rounded-lg flex justify-between items-center">
                 <span className="font-medium">{t("total_to_distribute")}</span>
                 <span className="text-2xl font-bold font-display">{totalToDistribute.toLocaleString()}</span>
               </div>

               <div id="calculation-results" className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                 <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">{t("projected_split")}</h4>
                 {STAKEHOLDERS_CONFIG.map((s, idx) => (
                   <div key={idx} className="flex justify-between text-sm border-b border-border/50 pb-1">
                     <span className="font-arabic">{s.name} ({s.percentage.toFixed(2)}%)</span>
                     <span className="font-semibold">{(totalToDistribute * (s.percentage/100)).toLocaleString()}</span>
                   </div>
                 ))}
               </div>

               <div className="flex gap-2">
                 <Button variant="outline" className="flex-1" onClick={handlePrintCalculated}>
                   <Download className="mr-2 h-4 w-4" /> {t("export_pdf")}
                 </Button>
                 <Button className="flex-1" onClick={handleCalculate} disabled={saving}>
                   {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : t("confirm_save")}
                 </Button>
               </div>
             </div>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

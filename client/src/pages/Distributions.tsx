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
import { useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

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

  const { data: monthStats } = useQuery<any>({
    queryKey: ["/api/stats/dashboard", { month: reportMonth, year: Number(reportYear) }],
    queryFn: async () => {
      const res = await fetch(`/api/stats/dashboard?month=${reportMonth}&year=${reportYear}`);
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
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
        toast({ title: t("success"), description: "Distribution calculated and waqf wallets funded" });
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
            <h1>${t("app_title")}</h1>
            <h2>${t("distribution_report")} - ${t(selectedMonth.toLowerCase())} ${selectedYear}</h2>
          </div>
          <div class="report-info">
             <span>${t("month")}: ${t(selectedMonth.toLowerCase())}</span>
             <span>${t("year")}: ${selectedYear}</span>
          </div>
          <div class="grid">
            ${STAKEHOLDERS_CONFIG.map(s => `
              <div class="item">
                <span>${s.name} (${s.percentage.toFixed(2)}%)</span>
                <span>${(totalToDistribute * (s.percentage/100)).toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
          <div class="total">
            <span>${t("total_distributed")}</span>
            <span>${totalToDistribute.toLocaleString()}</span>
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

  const handlePrintMonthlyReport = () => {
    const dist = distributions?.find(d => d.month === reportMonth && d.year.toString() === reportYear);
    
    if (dist) {
      handlePrintHistory(dist);
    } else {
      const distributionData = STAKEHOLDERS_CONFIG.map(s => ({
        name: s.name,
        percentage: s.percentage,
        amount: totalToDistribute * (s.percentage / 100)
      }));
      
      const previewDist = {
        month: reportMonth,
        year: parseInt(reportYear),
        totalCollected: totalToDistribute.toString(),
        distributionData
      };
      handlePrintHistory(previewDist);
    }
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
            <h1>${t("app_title")}</h1>
            <h2>${t("distribution_report")} - ${t(d.month.toLowerCase())} ${d.year}</h2>
          </div>
          <div class="report-info">
             <span>${t("month")}: ${t(d.month.toLowerCase())}</span>
             <span>${t("year")}: ${d.year}</span>
          </div>
          <div class="grid">
            ${(d.distributionData as any[]).map(s => `
              <div class="item">
                <span>${s.name} (${Number(s.percentage).toFixed(2)}%)</span>
                <span>${Number(s.amount).toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
          <div class="total">
            <span>${t("total_distributed")}</span>
            <span>${Number(d.totalCollected).toLocaleString()}</span>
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
    const yearInt = parseInt(reportYear);
    const yearDistributions = distributions?.filter(d => d.year === yearInt) || [];
    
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
    } else {
      STAKEHOLDERS_CONFIG.forEach(s => {
        yearlyBreakdown[s.name].amount = totalToDistribute * (s.percentage / 100);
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
            <h1>${t("app_title")}</h1>
            <h2>${t("annual_distribution_report")} - ${reportYear}</h2>
          </div>
          <div class="report-info">
            <span>${t("year")}: ${reportYear}</span>
          </div>
          <div class="grid">
            ${Object.entries(yearlyBreakdown).map(([name, data]) => `
              <div class="item">
                <span>${name} (${data.percentage.toFixed(2)}%)</span>
                <span>${data.amount.toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
          <div class="total">
            <span>${t("total_distributed")}</span>
            <span>${totalYearly.toLocaleString()}</span>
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

        <Card className="print:border-none print:shadow-none">
          <CardHeader className="flex flex-row items-center justify-between print:pb-2">
            <div>
              <CardTitle>{t("current_month_distribution")}</CardTitle>
              <p className="text-sm text-muted-foreground print:hidden">{t(reportMonth.toLowerCase())} {reportYear}</p>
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

        <Dialog open={showCalculator} onOpenChange={setShowCalculator}>
          <DialogContent className="sm:max-w-[600px]">
             <div className="space-y-6">
               <h2 className="text-xl font-bold">{t("new_distribution")}</h2>
               
               <div className="grid grid-cols-2 gap-4">
                 <div className="space-y-2">
                   <label className="text-sm font-medium">{t("manual_amount")} ({t("optional")})</label>
                   <Input 
                     type="number" 
                     placeholder={monthStats?.totalCollectedThisMonth?.toString()} 
                     value={manualAmount} 
                     onChange={e => setManualAmount(e.target.value)} 
                   />
                 </div>
                 <div className="space-y-2">
                   <label className="text-sm font-medium">{t("month")}</label>
                   <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                     <SelectTrigger className="w-full font-arabic"><SelectValue /></SelectTrigger>
                     <SelectContent>
                       {months.map(m => (
                         <SelectItem key={m} value={m} className="font-arabic">{t(m.toLowerCase())}</SelectItem>
                       ))}
                     </SelectContent>
                   </Select>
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

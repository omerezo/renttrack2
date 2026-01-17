import { Layout } from "@/components/Layout";
import { useState } from "react";
import { usePayments } from "@/hooks/use-payments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useTranslation } from "react-i18next";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AnnualReports() {
  const { t, i18n } = useTranslation();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<string>(currentYear.toString());
  const { data: payments } = usePayments({ year });

  const years = Array.from({ length: 5 }, (_, i) => (currentYear - 2 + i).toString());

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Aggregate by month
  const monthlyData = new Array(12).fill(0).map((_, i) => {
    const monthName = months[i];
    const total = payments
      ?.filter(p => p.month === monthName)
      .reduce((sum, p) => sum + Number(p.amount), 0) || 0;
    
    return { name: t(monthName.toLowerCase()).substring(0, 3), full: t(monthName.toLowerCase()), total };
  });

  const grandTotal = monthlyData.reduce((sum, m) => sum + m.total, 0);

  const handlePrint = () => {
    window.print();
  };

  return (
    <Layout>
      <div className="space-y-8 print:m-0 print:p-0">
         <div className="flex justify-between items-center print:hidden">
            <div>
              <h1 className="text-3xl font-bold font-display text-foreground">{t("annual_report")}</h1>
              <p className="text-muted-foreground mt-1">{t("yearly_performance")}</p>
            </div>
            <div className="flex gap-2">
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {years.map(y => (
                    <SelectItem key={y} value={y}>{y}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button variant="outline" onClick={handlePrint}>
                <Download className="mr-2 h-4 w-4" /> {t("export_pdf")}
              </Button>
            </div>
         </div>

         {/* This header only shows during print */}
         <div className="hidden print:block mb-8 text-center border-b pb-4">
           <h1 className="text-2xl font-bold">{t("app_title")}</h1>
           <h2 className="text-xl">{t("annual_report")} - {year}</h2>
           <p className="text-xs text-muted-foreground mt-2">
             {t("printed_on")}: {new Date().toLocaleString(i18n.language === 'ar' ? 'ar-SD' : 'en-US')}
           </p>
         </div>

         <div className="grid md:grid-cols-2 gap-6 print:grid-cols-2 print:gap-4 print:mb-8">
           <Card className="print:border-none print:shadow-none">
             <CardHeader>
               <CardTitle>{t("total_annual_collection")}</CardTitle>
             </CardHeader>
             <CardContent>
               <div className="text-4xl font-bold text-primary print:text-black">{grandTotal.toLocaleString()}</div>
               <p className="text-sm text-muted-foreground mt-2 print:text-black">{t("across_all_months")}</p>
             </CardContent>
           </Card>
           <Card className="print:border-none print:shadow-none">
             <CardHeader><CardTitle>{t("average_monthly")}</CardTitle></CardHeader>
             <CardContent>
               <div className="text-4xl font-bold text-foreground print:text-black">{(grandTotal / 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
             </CardContent>
           </Card>
         </div>

         <Card className="border-border shadow-sm print:border-none print:shadow-none">
           <CardHeader><CardTitle>{t("monthly_breakdown")}</CardTitle></CardHeader>
           <CardContent>
             <div className="h-[400px] w-full print:h-[300px]">
               <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={monthlyData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                   <XAxis dataKey="name" axisLine={false} tickLine={false} />
                   <YAxis axisLine={false} tickLine={false} />
                   <Tooltip 
                      formatter={(val: number) => [val.toLocaleString(), t("paid")]}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                   />
                   <Bar dataKey="total" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={40} />
                 </BarChart>
               </ResponsiveContainer>
             </div>
           </CardContent>
         </Card>
      </div>
    </Layout>
  );
}

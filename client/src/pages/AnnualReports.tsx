import { Layout } from "@/components/Layout";
import { useState } from "react";
import { usePayments } from "@/hooks/use-payments";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useTranslation } from "react-i18next";

export default function AnnualReports() {
  const { t } = useTranslation();
  const [year, setYear] = useState<string>("2024");
  const { data: payments } = usePayments({ year });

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

  return (
    <Layout>
      <div className="space-y-8">
         <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold font-display text-foreground">{t("annual_report")}</h1>
              <p className="text-muted-foreground mt-1">{t("yearly_performance")}</p>
            </div>
            <Select value={year} onValueChange={setYear}>
              <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="2023">2023</SelectItem>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
              </SelectContent>
            </Select>
         </div>

         <div className="grid md:grid-cols-2 gap-6">
           <Card>
             <CardHeader>
               <CardTitle>{t("total_annual_collection")}</CardTitle>
             </CardHeader>
             <CardContent>
               <div className="text-4xl font-bold text-primary">${grandTotal.toLocaleString()}</div>
               <p className="text-sm text-muted-foreground mt-2">{t("across_all_months")}</p>
             </CardContent>
           </Card>
           <Card>
             <CardHeader><CardTitle>{t("average_monthly")}</CardTitle></CardHeader>
             <CardContent>
               <div className="text-4xl font-bold text-foreground">${(grandTotal / 12).toLocaleString(undefined, { maximumFractionDigits: 0 })}</div>
             </CardContent>
           </Card>
         </div>

         <Card className="border-border shadow-sm">
           <CardHeader><CardTitle>{t("monthly_breakdown")}</CardTitle></CardHeader>
           <CardContent>
             <div className="h-[400px] w-full">
               <ResponsiveContainer width="100%" height="100%">
                 <BarChart data={monthlyData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                   <XAxis dataKey="name" axisLine={false} tickLine={false} />
                   <YAxis axisLine={false} tickLine={false} tickFormatter={(val) => `$${val/1000}k`} />
                   <Tooltip 
                      formatter={(val: number) => [`$${val.toLocaleString()}`, t("paid")]}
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

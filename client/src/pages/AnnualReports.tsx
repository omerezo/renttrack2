import { Layout } from "@/components/Layout";
import { useState } from "react";
import { usePayments } from "@/hooks/use-payments";
import { useStores } from "@/hooks/use-stores";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { useTranslation } from "react-i18next";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import waqfLogo from "@assets/Logo_Elobied_Waqf2_1768848328353.png";

export default function AnnualReports() {
  const { t, i18n } = useTranslation();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState<string>(currentYear.toString());
  
  const { data: stores } = useStores();
  const { data: payments } = usePayments({ year });

  const activeStores = stores?.filter(s => s.isActive) || [];
  const years = Array.from({ length: 5 }, (_, i) => (currentYear - 2 + i).toString());

  const months = [
    'January', 'February', 'March', 'April', 'May', 'June', 
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Aggregate by month for chart
  const monthlyData = new Array(12).fill(0).map((_, i) => {
    const monthName = months[i];
    const total = payments
      ?.filter(p => p.month === monthName)
      .reduce((sum, p) => sum + Number(p.amount), 0) || 0;
    
    return { name: t(monthName.toLowerCase()).substring(0, 3), full: t(monthName.toLowerCase()), total };
  });

  const grandTotal = monthlyData.reduce((sum, m) => sum + m.total, 0);

  // Aggregate by store for table
  const storeData = activeStores.map(store => {
    const storePayments = payments?.filter(p => p.storeId === store.id) || [];
    const paid = storePayments.reduce((sum, p) => sum + Number(p.amount), 0);
    const annualRent = Number(store.monthlyRent) * 12;
    const remaining = Math.max(0, annualRent - paid);
    
    let status = t("unpaid");
    if (paid >= annualRent) status = t("paid");
    else if (paid > 0) status = t("partial");

    return {
      ...store,
      paid,
      annualRent,
      remaining,
      status
    };
  });

  const handlePrint = () => {
    // Add print class to body before printing
    document.body.classList.add('printing');
    window.print();
    // Remove after printing
    setTimeout(() => {
      document.body.classList.remove('printing');
    }, 100);
  };

  return (
    <Layout>
      <div className="space-y-8 print:m-0 print:p-0">
         <div className="flex justify-between items-center print:hidden">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 w-full">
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
         </div>

         {/* This header only shows during print */}
         <div className="print-header" style={{ display: 'none' }}>
           <div style={{ textAlign: 'center', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '1px solid #ccc' }}>
             <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.75rem' }}>
               <img src={waqfLogo} alt="Waqf Logo" style={{ height: '64px', width: 'auto' }} />
             </div>
             <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: 0 }}>{t("app_title")}</h1>
             <h2 style={{ fontSize: '1.25rem', margin: '0.5rem 0' }}>{t("annual_report")} - {year}</h2>
             <p style={{ fontSize: '0.75rem', color: '#666', marginTop: '0.5rem' }}>
               {t("printed_on")}: {new Date().toLocaleString(i18n.language === 'ar' ? 'ar-SD' : 'en-US')}
             </p>
           </div>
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

         <Card className="border-border shadow-sm print:hidden">
           <CardHeader><CardTitle>{t("monthly_breakdown")}</CardTitle></CardHeader>
           <CardContent>
             <div className="h-[400px] w-full">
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

         <div className="border border-border rounded-xl overflow-hidden shadow-sm print:border print:border-gray-300 print:shadow-none print:rounded-none">
           <Table className="print:text-xs">
             <TableHeader>
               <TableRow className="bg-muted/50 print:bg-white">
                 <TableHead className="text-center print:text-black print:font-bold">{t("store_id")}</TableHead>
                 <TableHead className="text-center print:text-black print:font-bold">{t("store_name")}</TableHead>
                 <TableHead className="text-center print:text-black print:font-bold">{t("tenant_name")}</TableHead>
                 <TableHead className="text-center print:text-black print:font-bold">{t("months_count")}</TableHead>
                 <TableHead className="text-center print:text-black print:font-bold">{t("annual_rent")}</TableHead>
                 <TableHead className="text-center print:text-black print:font-bold">{t("paid_amount")}</TableHead>
                 <TableHead className="text-center print:text-black print:font-bold">{t("remaining_amount")}</TableHead>
                 <TableHead className="text-center print:text-black print:font-bold">{t("status")}</TableHead>
               </TableRow>
             </TableHeader>
             <TableBody>
               {storeData.map((data) => (
                 <TableRow key={data.id} className="print:bg-transparent">
                   <TableCell className="text-center font-mono text-xs print:text-black">#{data.storeId}</TableCell>
                   <TableCell className="text-center font-medium print:text-black">{data.name}</TableCell>
                   <TableCell className="text-center print:text-black">{data.tenantName}</TableCell>
                   <TableCell className="text-center print:text-black">12</TableCell>
                   <TableCell className="text-center print:text-black">{data.annualRent.toLocaleString()}</TableCell>
                   <TableCell className="text-center font-semibold print:text-black">{data.paid.toLocaleString()}</TableCell>
                   <TableCell className="text-center print:text-black">{data.remaining.toLocaleString()}</TableCell>
                   <TableCell className="text-center">
                     <Badge 
                       variant={data.status === t("paid") ? "default" : data.status === t("partial") ? "secondary" : "destructive"}
                       className={cn(
                         data.status === t("paid") ? "bg-emerald-100 text-emerald-800" : data.status === t("partial") ? "bg-yellow-100 text-yellow-800" : "bg-rose-100 text-rose-800",
                         "print:bg-transparent print:p-0 print:text-black print:border-none"
                       )}
                     >
                       {data.status}
                     </Badge>
                   </TableCell>
                 </TableRow>
               ))}
             </TableBody>
           </Table>
         </div>
      </div>
    </Layout>
  );
}

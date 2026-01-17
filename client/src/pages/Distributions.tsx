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
import { Loader2, Calculator } from "lucide-react";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";

export default function Distributions() {
  const { t } = useTranslation();
  const { data: shareholders } = useShareholders();
  const { data: distributions } = useDistributions();
  const { data: stats } = useDashboardStats();
  const { mutate: createDistribution, isPending: saving } = useCreateDistribution();
  const { toast } = useToast();
  
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toLocaleString('en-US', { month: 'long' }));
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [manualAmount, setManualAmount] = useState<string>("");
  const [showCalculator, setShowCalculator] = useState(false);

  const months = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December'
  ];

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
        toast({ title: t("success"), description: "Distribution calculated and saved" });
        setShowCalculator(false);
        setManualAmount("");
      }
    });
  };

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("distribution")}</h1>
            <p className="text-muted-foreground mt-1">{t("distributions_desc")}</p>
          </div>
          <Button onClick={() => setShowCalculator(true)} size="lg">
            <Calculator className="mr-2 h-4 w-4" /> {t("calculate_new")}
          </Button>
        </div>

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

               <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
                 <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">{t("projected_split")}</h4>
                 {STAKEHOLDERS_CONFIG.map((s, idx) => (
                   <div key={idx} className="flex justify-between text-sm border-b border-border/50 pb-1">
                     <span className="font-arabic">{s.name} ({s.percentage.toFixed(2)}%)</span>
                     <span className="font-semibold">{(totalToDistribute * (s.percentage/100)).toLocaleString()}</span>
                   </div>
                 ))}
               </div>

               <Button className="w-full" onClick={handleCalculate} disabled={saving}>
                 {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : t("confirm_save")}
               </Button>
             </div>
          </DialogContent>
        </Dialog>

        {/* History Table */}
        <Card>
          <CardHeader><CardTitle>{t("history")}</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("period")}</TableHead>
                  <TableHead>{t("total_distributed")}</TableHead>
                  <TableHead>{t("breakdown")}</TableHead>
                  <TableHead className="text-right">{t("date_created")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {distributions?.map(d => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{t(d.month.toLowerCase())} {d.year}</TableCell>
                    <TableCell className="font-bold text-primary">{Number(d.totalCollected).toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2 text-[10px]">
                        {(d.distributionData as any[]).map((item, i) => (
                           <div key={i} className="bg-muted px-2 py-1 rounded whitespace-nowrap">
                             <span className="font-semibold font-arabic">{item.name}:</span> {Number(item.amount).toLocaleString()}
                           </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground text-xs">
                      {format(new Date(d.createdAt!), 'MMM d, yyyy')}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}

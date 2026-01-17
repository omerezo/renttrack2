import { Layout } from "@/components/Layout";
import { useShareholders, useCreateShareholder } from "@/hooks/use-shareholders";
import { useDistributions, useCreateDistribution } from "@/hooks/use-distributions";
import { useDashboardStats } from "@/hooks/use-stats";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Plus, Calculator } from "lucide-react";
import { format } from "date-fns";

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function Distributions() {
  const { data: shareholders } = useShareholders();
  const { data: distributions } = useDistributions();
  const { data: stats } = useDashboardStats();
  const { mutate: createDistribution, isPending: saving } = useCreateDistribution();
  const { toast } = useToast();
  
  const [selectedMonth, setSelectedMonth] = useState<string>(new Date().toLocaleString('default', { month: 'long' }));
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [showCalculator, setShowCalculator] = useState(false);

  // In a real app, calculate based on selected month's actual total from API
  const totalCollected = stats?.totalCollectedThisMonth || 0; 
  
  const handleCalculate = () => {
    if (!shareholders || shareholders.length === 0) {
      toast({ title: "Error", description: "No shareholders found", variant: "destructive" });
      return;
    }
    
    const distributionData = shareholders.map(s => ({
      name: s.name,
      percentage: Number(s.sharePercentage),
      amount: totalCollected * (Number(s.sharePercentage) / 100)
    }));
    
    createDistribution({
      month: selectedMonth,
      year: selectedYear,
      totalCollected: totalCollected.toString(),
      distributionData: distributionData,
    }, {
      onSuccess: () => {
        toast({ title: "Success", description: "Distribution calculated and saved" });
        setShowCalculator(false);
      }
    });
  };

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">Distributions</h1>
            <p className="text-muted-foreground mt-1">Calculate and track monthly shareholder payouts.</p>
          </div>
          <Button onClick={() => setShowCalculator(true)} size="lg">
            <Calculator className="mr-2 h-4 w-4" /> Calculate New
          </Button>
        </div>

        {/* Calculation Modal */}
        <Dialog open={showCalculator} onOpenChange={setShowCalculator}>
          <DialogContent className="sm:max-w-[600px]">
             <div className="space-y-6">
               <h2 className="text-xl font-bold">New Distribution</h2>
               
               <div className="grid grid-cols-2 gap-4">
                 <div className="space-y-2">
                   <label className="text-sm font-medium">Month</label>
                   <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                     <SelectTrigger><SelectValue /></SelectTrigger>
                     <SelectContent>
                       {['January','February','March','April','May','June','July','August','September','October','November','December'].map(m => (
                         <SelectItem key={m} value={m}>{m}</SelectItem>
                       ))}
                     </SelectContent>
                   </Select>
                 </div>
                 <div className="space-y-2">
                   <label className="text-sm font-medium">Year</label>
                   <Input type="number" value={selectedYear} onChange={e => setSelectedYear(parseInt(e.target.value))} />
                 </div>
               </div>

               <div className="bg-muted p-4 rounded-lg flex justify-between items-center">
                 <span className="font-medium">Total Collected (Auto-fetched)</span>
                 <span className="text-2xl font-bold font-display">${totalCollected.toLocaleString()}</span>
               </div>

               <div className="space-y-3">
                 <h4 className="font-medium text-sm text-muted-foreground uppercase tracking-wider">Projected Split</h4>
                 {shareholders?.map(s => (
                   <div key={s.id} className="flex justify-between text-sm">
                     <span>{s.name} ({s.sharePercentage}%)</span>
                     <span className="font-semibold">${(totalCollected * (Number(s.sharePercentage)/100)).toLocaleString()}</span>
                   </div>
                 ))}
               </div>

               <Button className="w-full" onClick={handleCalculate} disabled={saving}>
                 {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : "Confirm & Save Distribution"}
               </Button>
             </div>
          </DialogContent>
        </Dialog>

        {/* History Table */}
        <Card>
          <CardHeader><CardTitle>Distribution History</CardTitle></CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Period</TableHead>
                  <TableHead>Total Distributed</TableHead>
                  <TableHead>Breakdown</TableHead>
                  <TableHead className="text-right">Date Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {distributions?.map(d => (
                  <TableRow key={d.id}>
                    <TableCell className="font-medium">{d.month} {d.year}</TableCell>
                    <TableCell className="font-bold text-primary">${Number(d.totalCollected).toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="flex gap-2 text-xs">
                        {(d.distributionData as any[]).map((item, i) => (
                           <div key={i} className="bg-muted px-2 py-1 rounded">
                             <span className="font-semibold">{item.name}:</span> ${Number(item.amount).toLocaleString()}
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

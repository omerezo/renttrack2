import { Layout } from "@/components/Layout";
import { useDashboardStats } from "@/hooks/use-stats";
import { StatCard } from "@/components/StatCard";
import { Store, Wallet, TrendingUp, AlertCircle, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { PaymentForm } from "@/components/PaymentForm";
import { useState, useEffect } from "react";
import { format } from "date-fns";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";

const months = [
  'January', 'February', 'March', 'April', 'May', 'June', 
  'July', 'August', 'September', 'October', 'November', 'December'
];

export default function Dashboard() {
  const currentDate = new Date();
  const prevDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
  const [selectedMonth, setSelectedMonth] = useState<string>(
    prevDate.toLocaleString('en-US', { month: 'long' })
  );
  const [selectedYear, setSelectedYear] = useState<string>(
    prevDate.getFullYear().toString()
  );
  
  const { data: stats, isLoading, refetch } = useDashboardStats({ 
    month: selectedMonth, 
    year: selectedYear 
  });
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  // Refetch when the component mounts or when redirected to it
  useEffect(() => {
    refetch();
  }, [refetch]);

  // Mock data for the chart - in a real app this would come from the API stats
  const chartData = [
    { name: 'Jan', collected: 45000, target: 50000 },
    { name: 'Feb', collected: 52000, target: 50000 },
    { name: 'Mar', collected: 48000, target: 50000 },
    { name: 'Apr', collected: 61000, target: 52000 },
    { name: 'May', collected: 55000, target: 52000 },
    { name: 'Jun', collected: 67000, target: 55000 },
  ];

  return (
    <Layout>
      <div className="space-y-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold font-display text-foreground">{t("dashboard")}</h1>
            <p className="text-muted-foreground mt-1">{t("dashboard_performance")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
              <SelectTrigger className="w-[140px]" data-testid="select-dashboard-month">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {months.map(m => (
                  <SelectItem key={m} value={m}>{t(m.toLowerCase())}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-[100px]" data-testid="select-dashboard-year">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="2024">2024</SelectItem>
                <SelectItem value="2025">2025</SelectItem>
                <SelectItem value="2026">2026</SelectItem>
              </SelectContent>
            </Select>
            <Dialog open={isPaymentModalOpen} onOpenChange={setIsPaymentModalOpen}>
              <DialogTrigger asChild>
                <Button size="lg" className="shadow-lg shadow-primary/20">
                  <Plus className="mr-2 h-4 w-4" /> {t("record_payment")}
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[500px]">
                <PaymentForm onSuccess={() => setIsPaymentModalOpen(false)} />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-5">
          <StatCard
            title={t("total_stores")}
            value={isLoading ? "-" : stats?.totalStores || 0}
            icon={<Store size={20} />}
            trend={`${stats?.activeStores || 0} ${t("active")}`}
            trendUp={true}
          />
          <StatCard
            title={t("collected_this_month")}
            value={isLoading ? "-" : `${stats?.totalCollectedThisMonth?.toLocaleString() || 0}`}
            icon={<Wallet size={20} />}
            trend={`${stats?.collectionPercentage?.toFixed(1) || 0}%`}
            trendUp={true}
          />
          <StatCard
            title={t("remaining_amount")}
            value={isLoading ? "-" : `${Math.max(0, (stats?.expectedMonthlyRent || 0) - (stats?.totalCollectedThisMonth || 0)).toLocaleString()}`}
            icon={<AlertCircle size={20} />}
            className="border-rose-200 bg-rose-50/30 dark:bg-rose-900/10 dark:border-rose-800"
          />
          <StatCard
            title={t("expected_rent")}
            value={isLoading ? "-" : `${stats?.expectedMonthlyRent?.toLocaleString() || 0}`}
            icon={<TrendingUp size={20} />}
            className="border-blue-200 bg-blue-50/30 dark:bg-blue-900/10 dark:border-blue-800"
          />
          <StatCard
            title={t("collection_rate")}
            value={isLoading ? "-" : `${stats?.collectionPercentage?.toFixed(1) || 0}%`}
            icon={<AlertCircle size={20} />}
            trend={100 - (stats?.collectionPercentage || 0) < 10 ? "Good" : "Attention Needed"}
            trendUp={(stats?.collectionPercentage || 0) > 90}
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-7">
          {/* Chart Section */}
          <Card className="lg:col-span-4 border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle>{t("collection_trends")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                    <Tooltip
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="collected" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={32} />
                    <Bar dataKey="target" fill="#e2e8f0" radius={[4, 4, 0, 0]} barSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Recent Payments Section */}
          <Card className="lg:col-span-3 border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle>{t("recent_payments")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="h-[300px] w-full mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#6b7280' }} />
                    <Tooltip
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                    />
                    <Bar dataKey="collected" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} barSize={32} />
                    <Bar dataKey="target" fill="#e2e8f0" radius={[4, 4, 0, 0]} barSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>

          {/* Recent Payments Section */}
          <Card className="lg:col-span-3 border-border/60 shadow-sm">
            <CardHeader>
              <CardTitle>{t("recent_payments")}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-center">{t("store")}</TableHead>
                      <TableHead className="text-center">{t("amount")}</TableHead>
                      <TableHead className="text-center">{t("remaining")}</TableHead>
                      <TableHead className="text-center">{t("date")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {isLoading ? (
                      <TableRow><TableCell colSpan={4} className="text-center h-24">{t("loading")}</TableCell></TableRow>
                    ) : stats?.recentPayments?.length === 0 ? (
                      <TableRow><TableCell colSpan={4} className="text-center h-24">{t("no_records")}</TableCell></TableRow>
                    ) : (
                      stats?.recentPayments?.map((payment: any) => {
                        const store = (stats as any)?.stores?.find((s: any) => s.id === payment.storeId);
                        const expected = store ? Number(store.monthlyRent) : 0;
                        const paid = Number(payment.amount);
                        const remaining = Math.max(0, expected - paid);
                        
                        return (
                          <TableRow key={payment.id}>
                            <TableCell className="font-medium text-center font-arabic">{store?.name || `Store #${payment.storeId}`}</TableCell>
                            <TableCell className="text-center">{paid.toLocaleString()}</TableCell>
                            <TableCell className="text-center">{remaining.toLocaleString()}</TableCell>
                            <TableCell className="text-center text-muted-foreground text-xs font-arabic">
                              {t(payment.month.toLowerCase())} {payment.year}
                            </TableCell>
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </Layout>
  );
}

import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes, isAuthenticated, canView, canEdit, canRecordPayment, isAdmin } from "./replit_integrations/auth";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { z } from "zod";
import { db } from "./db";
import { eq, sql, and, desc } from "drizzle-orm";
import { stores, payments, expenses } from "@shared/schema";
import { generateMonthlyReportPDF, generateAnnualReportPDF, generateLedgerPDF, generateBankAccountsPDF } from "./pdfGenerator";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // 1. Setup Auth
  await setupAuth(app);
  registerAuthRoutes(app);

  // 2. Setup Object Storage
  registerObjectStorageRoutes(app);

  // 3. API Routes

  // Stores (owner/admin can manage, all authenticated can view for payment forms)
  app.get(api.stores.list.path, isAuthenticated, async (req, res) => {
    const stores = await storage.getStores();
    res.json(stores);
  });

  app.get(api.stores.get.path, isAuthenticated, async (req, res) => {
    const store = await storage.getStore(Number(req.params.id));
    if (!store) return res.status(404).json({ message: "Store not found" });
    res.json(store);
  });

  app.post(api.stores.create.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const input = api.stores.create.input.parse(req.body);
      const store = await storage.createStore(input);
      res.status(201).json(store);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.put(api.stores.update.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const input = api.stores.update.input.parse(req.body);
      const store = await storage.updateStore(Number(req.params.id), input);
      res.json(store);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(404).json({ message: "Store not found" });
    }
  });

  app.delete(api.stores.delete.path, isAuthenticated, canEdit, async (req, res) => {
    await storage.deleteStore(Number(req.params.id));
    res.status(204).send();
  });

  // Payments (all can view, collector/owner/admin can record)
  app.get(api.payments.list.path, isAuthenticated, async (req, res) => {
    const filters = {
      month: req.query.month as string | undefined,
      year: req.query.year ? Number(req.query.year) : undefined,
      storeId: req.query.storeId ? Number(req.query.storeId) : undefined,
    };
    const payments = await storage.getPayments(filters);
    res.json(payments);
  });

  app.post(api.payments.create.path, isAuthenticated, canRecordPayment, async (req, res) => {
    try {
      const input = api.payments.create.input.parse(req.body);
      const payment = await storage.createPayment(input);
      res.status(201).json(payment);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.put(api.payments.update.path, isAuthenticated, isAdmin, async (req, res) => {
    try {
      const input = api.payments.update.input.parse(req.body);
      const payment = await storage.updatePayment(Number(req.params.id), input);
      if (!payment) {
        return res.status(404).json({ message: "Payment not found" });
      }
      res.json(payment);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(404).json({ message: "Payment not found" });
    }
  });

  app.delete(api.payments.delete.path, isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.deletePayment(Number(req.params.id));
      res.status(204).send();
    } catch (err) {
      res.status(404).json({ message: "Payment not found" });
    }
  });

  // Expenses (owner/admin can manage)
  app.get(api.expenses.list.path, isAuthenticated, canView, async (req, res) => {
    const expenses = await storage.getExpenses();
    res.json(expenses);
  });

  app.post(api.expenses.create.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const input = api.expenses.create.input.parse(req.body);
      const expense = await storage.createExpense(input);
      res.status(201).json(expense);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      throw err;
    }
  });

  app.put(api.expenses.update.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await storage.getExpenses();
      const expense = existing.find(e => e.id === id);
      if (!expense) return res.status(404).json({ message: "Expense not found" });
      if (expense.description.startsWith('distribution_for ')) {
        return res.status(403).json({ message: "Cannot modify distribution expenses" });
      }
      const input = api.expenses.update.input.parse(req.body);
      const updated = await storage.updateExpense(id, input);
      res.json(updated);
    } catch (err) {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ message: err.errors[0].message });
      }
      res.status(404).json({ message: "Expense not found" });
    }
  });

  app.delete(api.expenses.delete.path, isAuthenticated, canEdit, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await storage.getExpenses();
      const expense = existing.find(e => e.id === id);
      if (!expense) return res.status(404).json({ message: "Expense not found" });
      if (expense.description.startsWith('distribution_for ')) {
        return res.status(403).json({ message: "Cannot delete distribution expenses" });
      }
      await storage.deleteExpense(id);
      res.status(204).send();
    } catch (err) {
      res.status(500).json({ message: "Failed to delete expense" });
    }
  });

  app.post("/api/admin/recalculate-distributions", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const { month, year } = req.body;
      if (!month || !year) return res.status(400).json({ message: "month and year required" });

      const allPayments = await storage.getPayments({ year: Number(year) });
      const monthPayments = allPayments.filter(p => p.month === month && p.year === Number(year));
      const totalCollected = monthPayments.reduce((sum, p) => sum + Number(p.amount), 0);

      const waqfWallets = [
        { name: "رعاية الوقف", percentage: 5 },
        { name: "وقف مسجد الأبيض", percentage: 14.8259375 },
        { name: "وقف المسجد الإسلامي", percentage: 19.76791667 }
      ];

      const results: any[] = [];
      for (const wallet of waqfWallets) {
        const correctAmount = (totalCollected * (wallet.percentage / 100)).toFixed(2);

        const [existingExpense] = await db
          .select()
          .from(expenses)
          .where(
            and(
              eq(expenses.walletType, wallet.name),
              eq(expenses.month, month),
              eq(expenses.year, Number(year)),
              sql`${expenses.description} LIKE 'distribution_for%'`
            )
          );

        if (existingExpense) {
          await db
            .update(expenses)
            .set({ amount: correctAmount })
            .where(eq(expenses.id, existingExpense.id));
          results.push({ wallet: wallet.name, oldAmount: existingExpense.amount, newAmount: correctAmount, action: "updated" });
        } else {
          await db.insert(expenses).values({
            userId: "system",
            amount: correctAmount,
            description: `distribution_for ${wallet.name} for ${month} ${year}`,
            status: "allocated",
            walletType: wallet.name,
            month,
            year: Number(year),
            date: new Date()
          } as any);
          results.push({ wallet: wallet.name, newAmount: correctAmount, action: "created" });
        }
      }

      res.json({ totalCollected, results });
    } catch (err) {
      console.error("Recalculate distributions error:", err);
      res.status(500).json({ message: "Failed to recalculate distributions" });
    }
  });

  // Shareholders (owner/admin can manage)
  app.get(api.shareholders.list.path, isAuthenticated, canView, async (req, res) => {
    const shareholders = await storage.getShareholders();
    res.json(shareholders);
  });

  app.post(api.shareholders.create.path, isAuthenticated, canEdit, async (req, res) => {
    const input = api.shareholders.create.input.parse(req.body);
    const shareholder = await storage.createShareholder(input);
    res.status(201).json(shareholder);
  });

  // Wallets (owner/admin can manage)
  app.get("/api/wallets", isAuthenticated, canView, async (req, res) => {
    const wallets = await storage.getWallets();
    res.json(wallets);
  });

  app.post("/api/wallets", isAuthenticated, canEdit, async (req, res) => {
    try {
      const input = req.body;
      const wallet = await storage.createWallet(input);
      res.status(201).json(wallet);
    } catch (err) {
      res.status(400).json({ message: "Invalid wallet data" });
    }
  });

  app.put("/api/wallets/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const wallet = await storage.getWallet(Number(req.params.id));
      if (!wallet) return res.status(404).json({ message: "Wallet not found" });
      if (!wallet.isCustom) return res.status(403).json({ message: "Cannot edit predefined wallets" });
      const { name } = req.body;
      if (!name || !name.trim()) return res.status(400).json({ message: "Wallet name is required" });
      const updated = await storage.updateWallet(wallet.id, { name: name.trim() });
      res.json(updated);
    } catch (err) {
      console.error("Error updating wallet:", err);
      res.status(500).json({ message: "Failed to update wallet" });
    }
  });

  app.delete("/api/wallets/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const wallet = await storage.getWallet(Number(req.params.id));
      if (!wallet) return res.status(404).json({ message: "Wallet not found" });
      if (!wallet.isCustom) return res.status(403).json({ message: "Cannot delete predefined wallets" });
      await storage.deleteWallet(wallet.id);
      res.json({ message: "Wallet deleted" });
    } catch (err) {
      console.error("Error deleting wallet:", err);
      res.status(500).json({ message: "Failed to delete wallet" });
    }
  });

  // Distributions (owner/admin can manage)
  app.get(api.distributions.list.path, isAuthenticated, canView, async (req, res) => {
    const distributions = await storage.getDistributions();
    res.json(distributions);
  });

  app.post(api.distributions.create.path, isAuthenticated, canEdit, async (req, res) => {
    const input = api.distributions.create.input.parse(req.body);
    const distribution = await storage.createDistribution(input);
    res.status(201).json(distribution);
  });

  // Stats (viewer/owner/admin can view dashboard)
  app.get(api.stats.dashboard.path, isAuthenticated, canView, async (req, res) => {
    const month = req.query.month as string | undefined;
    const year = req.query.year ? Number(req.query.year) : undefined;
    
    if (month && year) {
      const allStoresResult = await storage.getStores();
      const [totalStoresResult] = await db.select({ count: sql<number>`count(*)` }).from(stores);
      const [activeStoresResult] = await db.select({ count: sql<number>`count(*)` }).from(stores).where(eq(stores.isActive, true));
      
      const [collectedResult] = await db
        .select({ total: sql<string>`sum(CAST(${payments.amount} AS NUMERIC))` })
        .from(payments)
        .where(and(eq(payments.month, month), eq(payments.year, year)));

      const [expectedResult] = await db
        .select({ total: sql<string>`sum(CAST(${stores.monthlyRent} AS NUMERIC))` })
        .from(stores)
        .where(eq(stores.isActive, true));

      const totalCollected = Number(collectedResult?.total || 0);
      const expectedRent = Number(expectedResult?.total || 0);
      const collectionPercentage = expectedRent > 0 ? (totalCollected / expectedRent) * 100 : 0;

      const recentPayments = await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(5);

      return res.json({
        totalStores: Number(totalStoresResult?.count || 0),
        activeStores: Number(activeStoresResult?.count || 0),
        totalCollectedThisMonth: totalCollected,
        expectedMonthlyRent: expectedRent,
        collectionPercentage: Math.round(collectionPercentage),
        recentPayments,
        stores: allStoresResult
      });
    }

    const stats = await storage.getDashboardStats();
    res.json(stats);
  });

  app.get("/api/stats/chart", isAuthenticated, canView, async (req, res) => {
    const year = req.query.year ? Number(req.query.year) : new Date().getFullYear();
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];

    const [expectedResult] = await db
      .select({ total: sql<string>`sum(CAST(${stores.monthlyRent} AS NUMERIC))` })
      .from(stores)
      .where(eq(stores.isActive, true));
    const expectedPerMonth = Number(expectedResult?.total || 0);

    const collectedByMonth = await db
      .select({
        month: payments.month,
        total: sql<string>`sum(CAST(${payments.amount} AS NUMERIC))`
      })
      .from(payments)
      .where(eq(payments.year, year))
      .groupBy(payments.month);

    const collectedMap = new Map(collectedByMonth.map(r => [r.month, Number(r.total || 0)]));

    const chartData = monthNames.map(m => ({
      name: m.substring(0, 3),
      month: m,
      collected: collectedMap.get(m) || 0,
      target: expectedPerMonth
    }));

    res.json(chartData);
  });

  // PDF Report Generation
  app.get("/api/reports/monthly/pdf", isAuthenticated, canView, async (req, res) => {
    try {
      const month = req.query.month as string || new Date().toLocaleString('en-US', { month: 'long' });
      const year = req.query.year as string || new Date().getFullYear().toString();
      const lang = req.query.lang as string || 'en';

      const allStores = await storage.getStores();
      const activeStores = allStores.filter(s => s.isActive);
      const allPayments = await storage.getPayments({ month, year: Number(year) });

      const storePaymentAggregation = new Map<number, { totalPaid: number, methods: Set<string>, lastRentAtTime?: string }>();
      allPayments.forEach(p => {
        const current = storePaymentAggregation.get(p.storeId) || { totalPaid: 0, methods: new Set<string>() };
        current.totalPaid += Number(p.amount);
        current.methods.add(p.paymentMethod);
        if (p.rentAtTime) current.lastRentAtTime = p.rentAtTime;
        storePaymentAggregation.set(p.storeId, current);
      });

      const totalCollected = allPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const totalExpected = activeStores.reduce((sum, s) => sum + Number(s.monthlyRent), 0);
      const totalRemaining = Math.max(0, totalExpected - totalCollected);
      const collectionRate = totalExpected > 0 ? (totalCollected / totalExpected) * 100 : 0;

      const t = (key: string) => {
        const translations: Record<string, Record<string, string>> = {
          en: {
            app_title: "Swaar Al-Dhahab Waqf Management - El-Obeid",
            monthly_report: "Monthly Report",
            printed_on: "Printed on",
            store_id: "Store ID",
            stores: "Store",
            tenant: "Tenant",
            expected_rent: "Expected",
            paid_amount: "Paid",
            remaining_amount: "Remaining",
            status: "Status",
            method: "Method",
            total_collected: "Total Collected",
            total_remaining: "Total Remaining",
            expected_revenue: "Expected Revenue",
            collection_rate: "Collection Rate",
            paid: "Paid",
            partial: "Partial",
            unpaid: "Unpaid",
            cash: "Cash",
            bank_transfer: "Bank Transfer",
            check: "Check"
          },
          ar: {
            app_title: "إدارة أوقاف سوار الذهب بالأبيض",
            monthly_report: "التقرير الشهري",
            printed_on: "تاريخ الطباعة",
            store_id: "رقم المتجر",
            stores: "المتجر",
            tenant: "المستأجر",
            expected_rent: "المتوقع",
            paid_amount: "المدفوع",
            remaining_amount: "المتبقي",
            status: "الحالة",
            method: "الطريقة",
            total_collected: "إجمالي التحصيل",
            total_remaining: "إجمالي المتبقي",
            expected_revenue: "الإيراد المتوقع",
            collection_rate: "نسبة التحصيل",
            paid: "مدفوع",
            partial: "جزئي",
            unpaid: "غير مدفوع",
            cash: "نقداً",
            bank_transfer: "تحويل بنكي",
            check: "شيك"
          }
        };
        return translations[lang]?.[key] || translations.en[key] || key;
      };

      const monthTranslations: Record<string, Record<string, string>> = {
        en: { January: 'January', February: 'February', March: 'March', April: 'April', May: 'May', June: 'June', July: 'July', August: 'August', September: 'September', October: 'October', November: 'November', December: 'December' },
        ar: { January: 'يناير', February: 'فبراير', March: 'مارس', April: 'أبريل', May: 'مايو', June: 'يونيو', July: 'يوليو', August: 'أغسطس', September: 'سبتمبر', October: 'أكتوبر', November: 'نوفمبر', December: 'ديسمبر' }
      };

      const storesData = activeStores.map(store => {
        const aggregation = storePaymentAggregation.get(store.id);
        const isPaid = !!aggregation;
        const paidAmount = aggregation?.totalPaid || 0;
        const expectedAmount = aggregation?.lastRentAtTime ? Number(aggregation.lastRentAtTime) : Number(store.monthlyRent);
        const remainingAmount = Math.max(0, expectedAmount - paidAmount);
        const isPartial = isPaid && paidAmount < expectedAmount;
        const status = isPaid ? (isPartial ? t("partial") : t("paid")) : t("unpaid");
        const methods = isPaid ? Array.from(aggregation!.methods).map(m => t(m.toLowerCase().replace(/\s+/g, "_"))).join(', ') : "-";

        return {
          storeId: store.storeId,
          name: store.name,
          tenantName: store.tenantName,
          expectedRent: expectedAmount,
          paidAmount: isPaid ? paidAmount : 0,
          remainingAmount,
          status,
          paymentMethod: methods
        };
      });

      const doc = generateMonthlyReportPDF({
        month: monthTranslations[lang]?.[month] || month,
        year,
        appTitle: t("app_title"),
        reportTitle: t("monthly_report"),
        printedOn: `${t("printed_on")}: ${new Date().toLocaleString(lang === 'ar' ? 'ar-SD' : 'en-US')}`,
        totalCollected,
        totalExpected,
        totalRemaining,
        collectionRate,
        stores: storesData,
        labels: {
          storeId: t("store_id"),
          stores: t("stores"),
          tenant: t("tenant"),
          expectedRent: t("expected_rent"),
          paidAmount: t("paid_amount"),
          remainingAmount: t("remaining_amount"),
          status: t("status"),
          method: t("method"),
          totalCollected: t("total_collected"),
          totalRemaining: t("total_remaining"),
          expectedRevenue: t("expected_revenue"),
          collectionRate: t("collection_rate")
        }
      });

      const filename = `monthly_report_${month}_${year}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      doc.pipe(res);
      doc.end();
    } catch (err) {
      console.error("Error generating monthly PDF:", err);
      res.status(500).json({ message: "Failed to generate PDF" });
    }
  });

  app.get("/api/reports/annual/pdf", isAuthenticated, canView, async (req, res) => {
    try {
      const year = req.query.year as string || new Date().getFullYear().toString();
      const lang = req.query.lang as string || 'en';

      const allStores = await storage.getStores();
      const activeStores = allStores.filter(s => s.isActive);
      const allPayments = await storage.getPayments({ year: Number(year) });

      const grandTotal = allPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const averageMonthly = grandTotal / 12;

      const t = (key: string) => {
        const translations: Record<string, Record<string, string>> = {
          en: {
            app_title: "Swaar Al-Dhahab Waqf Management - El-Obeid",
            annual_report: "Annual Report",
            printed_on: "Printed on",
            store_id: "Store ID",
            store_name: "Store Name",
            tenant_name: "Tenant Name",
            months_count: "Months",
            annual_rent: "Annual Rent",
            paid_amount: "Paid",
            remaining_amount: "Remaining",
            status: "Status",
            total_annual_collection: "Total Annual Collection",
            average_monthly: "Average Monthly",
            across_all_months: "Across all 12 months",
            paid: "Paid",
            partial: "Partial",
            unpaid: "Unpaid"
          },
          ar: {
            app_title: "إدارة أوقاف سوار الذهب بالأبيض",
            annual_report: "التقرير السنوي",
            printed_on: "تاريخ الطباعة",
            store_id: "رقم المتجر",
            store_name: "اسم المتجر",
            tenant_name: "اسم المستأجر",
            months_count: "الأشهر",
            annual_rent: "الإيجار السنوي",
            paid_amount: "المدفوع",
            remaining_amount: "المتبقي",
            status: "الحالة",
            total_annual_collection: "إجمالي التحصيل السنوي",
            average_monthly: "المتوسط الشهري",
            across_all_months: "عبر 12 شهراً",
            paid: "مدفوع",
            partial: "جزئي",
            unpaid: "غير مدفوع"
          }
        };
        return translations[lang]?.[key] || translations.en[key] || key;
      };

      const storesData = activeStores.map(store => {
        const storePayments = allPayments.filter(p => p.storeId === store.id);
        const paid = storePayments.reduce((sum, p) => sum + Number(p.amount), 0);
        const annualRent = Number(store.monthlyRent) * 12;
        const remaining = Math.max(0, annualRent - paid);
        
        let status = t("unpaid");
        if (paid >= annualRent) status = t("paid");
        else if (paid > 0) status = t("partial");

        return {
          storeId: store.storeId,
          name: store.name,
          tenantName: store.tenantName,
          annualRent,
          paidAmount: paid,
          remainingAmount: remaining,
          status
        };
      });

      const doc = generateAnnualReportPDF({
        year,
        appTitle: t("app_title"),
        reportTitle: t("annual_report"),
        printedOn: `${t("printed_on")}: ${new Date().toLocaleString(lang === 'ar' ? 'ar-SD' : 'en-US')}`,
        grandTotal,
        averageMonthly,
        stores: storesData,
        labels: {
          storeId: t("store_id"),
          storeName: t("store_name"),
          tenantName: t("tenant_name"),
          monthsCount: t("months_count"),
          annualRent: t("annual_rent"),
          paidAmount: t("paid_amount"),
          remainingAmount: t("remaining_amount"),
          status: t("status"),
          totalAnnualCollection: t("total_annual_collection"),
          averageMonthly: t("average_monthly"),
          acrossAllMonths: t("across_all_months")
        }
      });

      const filename = `annual_report_${year}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      doc.pipe(res);
      doc.end();
    } catch (err) {
      console.error("Error generating annual PDF:", err);
      res.status(500).json({ message: "Failed to generate PDF" });
    }
  });

  // Ledger - Combined view of all payments (income) and expenses (outgoing)
  app.get("/api/ledger", isAuthenticated, canView, async (req, res) => {
    try {
      const yearFilter = req.query.year as string | undefined;
      const typeFilter = req.query.type as string | undefined;

      const allPayments = await storage.getPayments(yearFilter && yearFilter !== 'all' ? { year: Number(yearFilter) } : {});
      const allExpenses = await storage.getExpenses();
      const allStores = await storage.getStores();

      const storeMap = new Map(allStores.map(s => [s.id, s]));

      type LedgerEntry = {
        id: string;
        date: string;
        type: 'payment' | 'expense';
        description: string;
        amountIn: number;
        amountOut: number;
        store?: string;
        month?: string;
        year?: number;
        walletType?: string;
        isEditable?: boolean;
        expenseId?: number;
      };

      const entries: LedgerEntry[] = [];

      if (!typeFilter || typeFilter === 'all' || typeFilter === 'payment') {
        allPayments.forEach(p => {
          const store = storeMap.get(p.storeId);
          entries.push({
            id: `p-${p.id}`,
            date: p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString(),
            type: 'payment',
            description: `${store?.name || ''} - ${store?.tenantName || ''} (${p.month} ${p.year})`,
            amountIn: Number(p.amount),
            amountOut: 0,
            store: store?.name,
            month: p.month,
            year: p.year,
          });
        });
      }

      if (!typeFilter || typeFilter === 'all' || typeFilter === 'expense') {
        const filteredExpenses = yearFilter && yearFilter !== 'all'
          ? allExpenses.filter(e => e.year === Number(yearFilter) || (!e.year && new Date(e.createdAt!).getFullYear() === Number(yearFilter)))
          : allExpenses;

        const mainSystemExpenses = filteredExpenses.filter(e => {
          const isDistribution = e.description.startsWith('distribution_for ');
          const isOperational = e.walletType === 'operational';
          return isDistribution || isOperational;
        });

        mainSystemExpenses.forEach(e => {
          let description = e.description;
          const isDistribution = description.startsWith('distribution_for ');
          if (isDistribution) {
            const walletName = description.replace('distribution_for ', '').split(' for ')[0];
            const periodPart = description.split(' for ').slice(1).join(' for ');
            description = `${walletName}${periodPart ? ` - ${periodPart}` : ''}`;
          }
          entries.push({
            id: `e-${e.id}`,
            date: e.date ? new Date(e.date).toISOString() : (e.createdAt ? new Date(e.createdAt).toISOString() : new Date().toISOString()),
            type: 'expense',
            description,
            amountIn: 0,
            amountOut: Number(e.amount),
            month: e.month || undefined,
            year: e.year || undefined,
            walletType: e.walletType || undefined,
            isEditable: !isDistribution,
            expenseId: e.id,
          });
        });
      }

      entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      let runningBalance = 0;
      const ledgerEntries = entries.map(entry => {
        runningBalance += entry.amountIn - entry.amountOut;
        return { ...entry, runningBalance };
      });

      const totalIncome = ledgerEntries.reduce((sum, e) => sum + e.amountIn, 0);
      const totalExpensesAmount = ledgerEntries.reduce((sum, e) => sum + e.amountOut, 0);
      const availableCredit = totalIncome - totalExpensesAmount;

      res.json({
        entries: ledgerEntries,
        summary: {
          totalIncome,
          totalExpenses: totalExpensesAmount,
          availableCredit,
          transactionCount: ledgerEntries.length,
        }
      });
    } catch (err) {
      console.error("Error fetching ledger:", err);
      res.status(500).json({ message: "Failed to fetch ledger data" });
    }
  });

  // Ledger PDF Export
  app.get("/api/reports/ledger/pdf", isAuthenticated, canView, async (req, res) => {
    try {
      const yearFilter = req.query.year as string || 'all';
      const typeFilter = req.query.type as string || 'all';
      const lang = req.query.lang as string || 'en';

      const allPayments = await storage.getPayments(yearFilter !== 'all' ? { year: Number(yearFilter) } : {});
      const allExpenses = await storage.getExpenses();
      const allStores = await storage.getStores();
      const storeMap = new Map(allStores.map(s => [s.id, s]));

      type LedgerEntry = { date: string; type: string; description: string; amountIn: number; amountOut: number; runningBalance: number; };
      const entries: LedgerEntry[] = [];

      if (typeFilter === 'all' || typeFilter === 'payment') {
        allPayments.forEach(p => {
          const store = storeMap.get(p.storeId);
          entries.push({
            date: p.createdAt ? new Date(p.createdAt).toISOString() : new Date().toISOString(),
            type: 'payment',
            description: `${store?.name || ''} - ${store?.tenantName || ''} (${p.month} ${p.year})`,
            amountIn: Number(p.amount),
            amountOut: 0,
            runningBalance: 0,
          });
        });
      }

      if (typeFilter === 'all' || typeFilter === 'expense') {
        const filteredExpenses = yearFilter !== 'all'
          ? allExpenses.filter(e => e.year === Number(yearFilter) || (!e.year && new Date(e.createdAt!).getFullYear() === Number(yearFilter)))
          : allExpenses;

        const mainSystemExpenses = filteredExpenses.filter(e => {
          const isDistribution = e.description.startsWith('distribution_for ');
          const isOperational = e.walletType === 'operational';
          return isDistribution || isOperational;
        });

        mainSystemExpenses.forEach(e => {
          let description = e.description;
          if (description.startsWith('distribution_for ')) {
            const walletName = description.replace('distribution_for ', '').split(' for ')[0];
            const periodPart = description.split(' for ').slice(1).join(' for ');
            description = `${walletName}${periodPart ? ` - ${periodPart}` : ''}`;
          }
          entries.push({
            date: e.date ? new Date(e.date).toISOString() : (e.createdAt ? new Date(e.createdAt).toISOString() : new Date().toISOString()),
            type: 'expense',
            description,
            amountIn: 0,
            amountOut: Number(e.amount),
            runningBalance: 0,
          });
        });
      }

      entries.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

      let runningBalance = 0;
      entries.forEach(entry => {
        runningBalance += entry.amountIn - entry.amountOut;
        entry.runningBalance = runningBalance;
      });

      const totalIncome = entries.reduce((sum, e) => sum + e.amountIn, 0);
      const totalExpensesAmount = entries.reduce((sum, e) => sum + e.amountOut, 0);
      const availableCredit = totalIncome - totalExpensesAmount;

      const t = (key: string) => {
        const translations: Record<string, Record<string, string>> = {
          en: {
            app_title: "Swaar Al-Dhahab Waqf Management - El-Obeid",
            ledger_report: "Financial Ledger",
            printed_on: "Printed on",
            date: "Date",
            transaction_type: "Type",
            description: "Description",
            amount_in: "Income",
            amount_out: "Expense",
            running_balance: "Balance",
            total_income: "Total Income",
            total_expenses: "Total Expenses",
            available_credit: "Available Credit",
            payment: "Payment",
            expense: "Expense",
            all_years: "All Years",
            financial_summary: "Financial Summary",
            transaction_count: "Transaction Count",
          },
          ar: {
            app_title: "إدارة أوقاف سوار الذهب بالأبيض",
            ledger_report: "السجل المالي",
            printed_on: "تاريخ الطباعة",
            date: "التاريخ",
            transaction_type: "النوع",
            description: "الوصف",
            amount_in: "الوارد",
            amount_out: "المنصرف",
            running_balance: "الرصيد",
            total_income: "إجمالي الواردات",
            total_expenses: "إجمالي المصروفات",
            available_credit: "الرصيد المتاح",
            payment: "دفعة إيجار",
            expense: "مصروف",
            all_years: "كل السنوات",
            financial_summary: "الملخص المالي",
            transaction_count: "عدد المعاملات",
          }
        };
        return translations[lang]?.[key] || translations.en[key] || key;
      };

      const yearLabel = yearFilter === 'all' ? t('all_years') : yearFilter;

      const doc = generateLedgerPDF({
        yearLabel,
        appTitle: t("app_title"),
        reportTitle: t("ledger_report"),
        printedOn: `${t("printed_on")}: ${new Date().toLocaleString(lang === 'ar' ? 'ar-SD' : 'en-US')}`,
        totalIncome,
        totalExpenses: totalExpensesAmount,
        availableCredit,
        transactionCount: entries.length,
        entries: entries.map(e => ({
          date: new Date(e.date).toLocaleDateString(lang === 'ar' ? 'ar-SD' : 'en-US'),
          type: t(e.type),
          description: e.description,
          amountIn: e.amountIn,
          amountOut: e.amountOut,
          runningBalance: e.runningBalance,
        })),
        labels: {
          date: t("date"),
          transactionType: t("transaction_type"),
          description: t("description"),
          amountIn: t("amount_in"),
          amountOut: t("amount_out"),
          runningBalance: t("running_balance"),
          totalIncome: t("total_income"),
          totalExpenses: t("total_expenses"),
          availableCredit: t("available_credit"),
          financialSummary: t("financial_summary"),
          transactionCount: t("transaction_count"),
        }
      });

      const filename = `ledger_${yearFilter}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      doc.pipe(res);
      doc.end();
    } catch (err) {
      console.error("Error generating ledger PDF:", err);
      res.status(500).json({ message: "Failed to generate PDF" });
    }
  });

  // === Bank Accounts PDF Export ===
  app.get("/api/bank-accounts/export-pdf", isAuthenticated, canView, async (req, res) => {
    try {
      const lang = (req.query.lang as string) || 'en';
      const t = (key: string) => {
        const translations: Record<string, Record<string, string>> = {
          en: {
            app_title: "Elobied Waqf Management",
            bank_accounts_report: "Bank Accounts Report",
            printed_on: "Printed on",
            bank_name: "Bank Name",
            account_number: "Account Number",
            notes: "Notes",
            connected_sources: "Connected Sources",
            system_balance: "System Balance",
            total_deposits: "Total Deposits",
            total_withdrawals: "Total Withdrawals",
            expected_balance: "Expected Balance",
            date: "Date",
            type: "Type",
            description: "Description",
            amount: "Amount",
            deposit: "Deposit",
            withdrawal: "Withdrawal",
            transactions: "Manual Transactions",
            no_transactions: "No transactions",
            main_system: "Main System (Rent)",
          },
          ar: {
            app_title: "إدارة اوقاف سوار الذهب بالابيض",
            bank_accounts_report: "تقرير الحسابات البنكية",
            printed_on: "طُبع في",
            bank_name: "اسم البنك",
            account_number: "رقم الحساب",
            notes: "ملاحظات",
            connected_sources: "المصادر المتصلة",
            system_balance: "رصيد النظام",
            total_deposits: "إجمالي الإيداعات",
            total_withdrawals: "إجمالي السحوبات",
            expected_balance: "الرصيد المتوقع",
            date: "التاريخ",
            type: "النوع",
            description: "الوصف",
            amount: "المبلغ",
            deposit: "إيداع",
            withdrawal: "سحب",
            transactions: "المعاملات اليدوية",
            no_transactions: "لا توجد معاملات",
            main_system: "النظام الرئيسي (الإيجارات)",
          }
        };
        return (translations[lang] || translations['en'])[key] || key;
      };

      const allAccounts = await storage.getBankAccounts();
      const allConnectionsList = await storage.getAllBankAccountConnections();
      
      const allPayments = await storage.getPayments();
      const allExpenses = await storage.getExpenses();
      const totalPayments = allPayments.reduce((sum, p) => sum + Number(p.amount), 0);
      const totalMainExpenses = allExpenses
        .filter((e) => e.walletType === 'general' || e.walletType === 'operational')
        .reduce((sum, e) => sum + Number(e.amount), 0);
      const mainBalance = totalPayments - totalMainExpenses;

      const getSourceBalance = (source: string): number => {
        if (source === "main") return mainBalance;
        const walletExpenses = allExpenses.filter(e => e.walletType === source);
        const totalAllocated = walletExpenses.reduce((sum, e) => sum + (e.status === 'allocated' ? Number(e.amount) : 0), 0);
        const totalConsumed = walletExpenses.reduce((sum, e) => sum + (e.status === 'consumed' ? Number(e.amount) : 0), 0);
        return totalAllocated - totalConsumed;
      };

      const getSourceLabel = (source: string): string => {
        if (source === "main") return t("main_system");
        return source;
      };

      const accountsData = await Promise.all(allAccounts.map(async (account) => {
        const connections = allConnectionsList.filter(c => c.bankAccountId === account.id);
        const transactions = await storage.getBankTransactions(account.id);
        const totalDeposits = transactions.reduce((sum, tx) => sum + (tx.type === 'deposit' ? Number(tx.amount) : 0), 0);
        const totalWithdrawals = transactions.reduce((sum, tx) => sum + (tx.type === 'withdrawal' ? Number(tx.amount) : 0), 0);
        const systemBalance = connections.reduce((sum, c) => sum + getSourceBalance(c.source), 0);
        
        return {
          bankName: account.bankName,
          accountNumber: account.accountNumber,
          notes: account.notes || '',
          connectedSources: connections.map(c => getSourceLabel(c.source)),
          systemBalance,
          totalDeposits,
          totalWithdrawals,
          expectedBalance: systemBalance + totalDeposits - totalWithdrawals,
          transactions: transactions.map(tx => ({
            date: tx.date ? new Date(tx.date).toLocaleDateString() : '',
            type: tx.type,
            description: tx.description,
            amount: Number(tx.amount),
          })),
        };
      }));

      const now = new Date();
      const doc = generateBankAccountsPDF({
        appTitle: t("app_title"),
        reportTitle: t("bank_accounts_report"),
        printedOn: `${t("printed_on")}: ${now.toLocaleDateString(lang === 'ar' ? 'ar-SD' : 'en-US')}`,
        accounts: accountsData,
        labels: {
          bankName: t("bank_name"),
          accountNumber: t("account_number"),
          notes: t("notes"),
          connectedSources: t("connected_sources"),
          systemBalance: t("system_balance"),
          totalDeposits: t("total_deposits"),
          totalWithdrawals: t("total_withdrawals"),
          expectedBalance: t("expected_balance"),
          date: t("date"),
          type: t("type"),
          description: t("description"),
          amount: t("amount"),
          deposit: t("deposit"),
          withdrawal: t("withdrawal"),
          transactions: t("transactions"),
          noTransactions: t("no_transactions"),
        }
      });

      const filename = `bank_accounts_report.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      doc.pipe(res);
      doc.end();
    } catch (err) {
      console.error("Error generating bank accounts PDF:", err);
      res.status(500).json({ message: "Failed to generate PDF" });
    }
  });

  // === Bank Accounts ===
  app.get("/api/bank-accounts", isAuthenticated, canView, async (req, res) => {
    try {
      const accounts = await storage.getBankAccounts();
      res.json(accounts);
    } catch (err) {
      console.error("Error fetching bank accounts:", err);
      res.status(500).json({ message: "Failed to fetch bank accounts" });
    }
  });

  app.get("/api/bank-accounts/:id", isAuthenticated, canView, async (req, res) => {
    try {
      const account = await storage.getBankAccount(Number(req.params.id));
      if (!account) return res.status(404).json({ message: "Bank account not found" });
      res.json(account);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch bank account" });
    }
  });

  app.post("/api/bank-accounts", isAuthenticated, canEdit, async (req, res) => {
    try {
      const { bankName, accountNumber, notes } = req.body;
      if (!bankName || !accountNumber) {
        return res.status(400).json({ message: "Bank name and account number are required" });
      }
      const account = await storage.createBankAccount({ bankName, accountNumber, notes: notes || null });
      res.status(201).json(account);
    } catch (err) {
      console.error("Error creating bank account:", err);
      res.status(500).json({ message: "Failed to create bank account" });
    }
  });

  app.put("/api/bank-accounts/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const { bankName, accountNumber, notes } = req.body;
      const updated = await storage.updateBankAccount(Number(req.params.id), { bankName, accountNumber, notes });
      res.json(updated);
    } catch (err) {
      console.error("Error updating bank account:", err);
      res.status(500).json({ message: "Failed to update bank account" });
    }
  });

  app.delete("/api/bank-accounts/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      await storage.deleteBankAccount(Number(req.params.id));
      res.json({ message: "Bank account deleted" });
    } catch (err) {
      console.error("Error deleting bank account:", err);
      res.status(500).json({ message: "Failed to delete bank account" });
    }
  });

  app.get("/api/bank-accounts/:id/connections", isAuthenticated, canView, async (req, res) => {
    try {
      const connections = await storage.getBankAccountConnections(Number(req.params.id));
      res.json(connections);
    } catch (err) {
      console.error("Error fetching connections:", err);
      res.status(500).json({ message: "Failed to fetch connections" });
    }
  });

  app.get("/api/bank-account-connections", isAuthenticated, canView, async (req, res) => {
    try {
      const connections = await storage.getAllBankAccountConnections();
      res.json(connections);
    } catch (err) {
      console.error("Error fetching all connections:", err);
      res.status(500).json({ message: "Failed to fetch connections" });
    }
  });

  app.post("/api/bank-accounts/:id/connect", isAuthenticated, canEdit, async (req, res) => {
    try {
      const { source } = req.body;
      if (!source) return res.status(400).json({ message: "Source is required" });
      const connection = await storage.addBankAccountConnection(Number(req.params.id), source);
      res.json(connection);
    } catch (err: any) {
      console.error("Error connecting bank account:", err);
      res.status(400).json({ message: err.message || "Failed to connect" });
    }
  });

  app.post("/api/bank-accounts/:id/disconnect", isAuthenticated, canEdit, async (req, res) => {
    try {
      const { source } = req.body;
      if (!source) return res.status(400).json({ message: "Source is required" });
      await storage.removeBankAccountConnection(Number(req.params.id), source);
      res.json({ message: "Disconnected" });
    } catch (err) {
      console.error("Error disconnecting bank account:", err);
      res.status(500).json({ message: "Failed to disconnect" });
    }
  });

  // Bank Transactions
  app.get("/api/bank-accounts/:id/transactions", isAuthenticated, canView, async (req, res) => {
    try {
      const transactions = await storage.getBankTransactions(Number(req.params.id));
      res.json(transactions);
    } catch (err) {
      res.status(500).json({ message: "Failed to fetch transactions" });
    }
  });

  app.post("/api/bank-accounts/:id/transactions", isAuthenticated, canEdit, async (req, res) => {
    try {
      const { type, amount, description, date } = req.body;
      if (!type || !amount || !description) {
        return res.status(400).json({ message: "Type, amount, and description are required" });
      }
      const transaction = await storage.createBankTransaction({
        bankAccountId: Number(req.params.id),
        type,
        amount: String(amount),
        description,
        date: date ? new Date(date) : new Date(),
      });
      res.status(201).json(transaction);
    } catch (err) {
      console.error("Error creating bank transaction:", err);
      res.status(500).json({ message: "Failed to create transaction" });
    }
  });

  app.put("/api/bank-transactions/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      const { type, amount, description, date } = req.body;
      if (type && !["deposit", "withdrawal"].includes(type)) {
        return res.status(400).json({ message: "Invalid type. Must be 'deposit' or 'withdrawal'" });
      }
      if (amount !== undefined && (isNaN(Number(amount)) || Number(amount) < 0)) {
        return res.status(400).json({ message: "Invalid amount" });
      }
      const updateData: any = {};
      if (type) updateData.type = type;
      if (amount !== undefined) updateData.amount = String(amount);
      if (description !== undefined) updateData.description = description;
      if (date) updateData.date = new Date(date);
      const transaction = await storage.updateBankTransaction(Number(req.params.id), updateData);
      if (!transaction) {
        return res.status(404).json({ message: "Transaction not found" });
      }
      res.json(transaction);
    } catch (err) {
      console.error("Error updating bank transaction:", err);
      res.status(500).json({ message: "Failed to update transaction" });
    }
  });

  app.delete("/api/bank-transactions/:id", isAuthenticated, canEdit, async (req, res) => {
    try {
      await storage.deleteBankTransaction(Number(req.params.id));
      res.json({ message: "Transaction deleted" });
    } catch (err) {
      console.error("Error deleting bank transaction:", err);
      res.status(500).json({ message: "Failed to delete transaction" });
    }
  });

  // Admin: Clear all data (payments, expenses, distributions, stores, shareholders)
  app.delete("/api/admin/clear-data", isAuthenticated, isAdmin, async (req, res) => {
    try {
      // Clear in order to respect foreign key constraints
      await storage.clearAllData();
      res.json({ message: "All data cleared successfully" });
    } catch (err) {
      console.error("Error clearing data:", err);
      res.status(500).json({ message: "Failed to clear data" });
    }
  });

  // Seed Data (if empty)
  const existingStores = await storage.getStores();
  if (existingStores.length === 0) {
    console.log("Seeding data...");
    await storage.createStore({
      storeId: "STORE-1",
      name: "Downtown Market 001",
      location: "123 Main St, City Center",
      tenantName: "John Doe",
      monthlyRent: "1500",
      isActive: true,
    });
    await storage.createStore({
      storeId: "STORE-2",
      name: "Uptown Plaza 002",
      location: "456 High St, Uptown",
      tenantName: "Jane Smith",
      monthlyRent: "2000",
      isActive: true,
    });
    await storage.createShareholder({
      name: "Owner A",
      sharePercentage: "60"
    });
    await storage.createShareholder({
      name: "Owner B",
      sharePercentage: "40"
    });
    console.log("Data seeded.");
  }

  return httpServer;
}

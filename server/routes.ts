import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { setupAuth, registerAuthRoutes, isAuthenticated, canView, canEdit, canRecordPayment, isAdmin } from "./replit_integrations/auth";
import { registerObjectStorageRoutes } from "./replit_integrations/object_storage";
import { z } from "zod";
import { db } from "./db";
import { eq, sql, and, desc } from "drizzle-orm";
import { stores, payments } from "@shared/schema";
import { generateMonthlyReportPDF, generateAnnualReportPDF } from "./pdfGenerator";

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
      const input = api.expenses.update.input.parse(req.body);
      const expense = await storage.updateExpense(Number(req.params.id), input);
      res.json(expense);
    } catch (err) {
       res.status(404).json({ message: "Expense not found" });
    }
  });

  app.delete(api.expenses.delete.path, isAuthenticated, canEdit, async (req, res) => {
    await storage.deleteExpense(Number(req.params.id));
    res.status(204).send();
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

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

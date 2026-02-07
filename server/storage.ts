import { db } from "./db";
import {
  stores,
  payments,
  expenses,
  shareholders,
  distributions,
  wallets,
  type Store,
  type InsertStore,
  type Payment,
  type InsertPayment,
  type Expense,
  type InsertExpense,
  type Shareholder,
  type InsertShareholder,
  type Distribution,
  type InsertDistribution,
  type DashboardStats,
  type WalletEntity,
  type InsertWallet
} from "@shared/schema";
import { eq, desc, sql, and } from "drizzle-orm";

export interface IStorage {
  // Stores
  getStores(): Promise<Store[]>;
  getStore(id: number): Promise<Store | undefined>;
  createStore(store: InsertStore): Promise<Store>;
  updateStore(id: number, store: Partial<InsertStore>): Promise<Store>;
  deleteStore(id: number): Promise<void>;

  // Payments
  getPayments(filters?: { month?: string; year?: number; storeId?: number }): Promise<Payment[]>;
  getPayment(id: number): Promise<Payment | undefined>;
  createPayment(payment: InsertPayment): Promise<Payment>;
  updatePayment(id: number, payment: Partial<InsertPayment>): Promise<Payment>;
  deletePayment(id: number): Promise<void>;

  // Expenses
  getExpenses(): Promise<Expense[]>;
  createExpense(expense: InsertExpense): Promise<Expense>;
  updateExpense(id: number, expense: Partial<InsertExpense>): Promise<Expense>;
  deleteExpense(id: number): Promise<void>;

  // Wallets
  getWallets(): Promise<WalletEntity[]>;
  createWallet(wallet: InsertWallet): Promise<WalletEntity>;

  // Shareholders
  getShareholders(): Promise<Shareholder[]>;
  createShareholder(shareholder: InsertShareholder): Promise<Shareholder>;

  // Distributions
  getDistributions(): Promise<Distribution[]>;
  createDistribution(distribution: InsertDistribution): Promise<Distribution>;

  // Stats
  getDashboardStats(): Promise<DashboardStats>;

  // Admin
  clearAllData(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Stores
  async getStores(): Promise<Store[]> {
    return await db.select().from(stores).orderBy(stores.id);
  }

  async getStore(id: number): Promise<Store | undefined> {
    const [store] = await db.select().from(stores).where(eq(stores.id, id));
    return store;
  }

  async createStore(insertStore: InsertStore): Promise<Store> {
    const [store] = await db.insert(stores).values(insertStore).returning();
    return store;
  }

  async updateStore(id: number, updates: Partial<InsertStore>): Promise<Store> {
    const [updated] = await db
      .update(stores)
      .set(updates)
      .where(eq(stores.id, id))
      .returning();
    return updated;
  }

  async deleteStore(id: number): Promise<void> {
    await db.delete(stores).where(eq(stores.id, id));
  }

  // Payments
  async getPayments(filters?: { month?: string; year?: number; storeId?: number }): Promise<Payment[]> {
    let query = db.select().from(payments).orderBy(desc(payments.createdAt));
    
    if (filters) {
      const conditions = [];
      if (filters.month) conditions.push(eq(payments.month, filters.month));
      if (filters.year) conditions.push(eq(payments.year, filters.year));
      if (filters.storeId) conditions.push(eq(payments.storeId, filters.storeId));
      
      if (conditions.length > 0) {
        // @ts-ignore
        query = query.where(and(...conditions));
      }
    }
    
    return await query;
  }

  async getPayment(id: number): Promise<Payment | undefined> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    return payment;
  }

  async createPayment(insertPayment: InsertPayment): Promise<Payment> {
    const store = await this.getStore(insertPayment.storeId);
    const paymentWithRent = {
      ...insertPayment,
      rentAtTime: store ? store.monthlyRent : null
    };
    const [payment] = await db.insert(payments).values(paymentWithRent).returning();

    // Automatically fund waqf wallets when a payment is recorded
    // Uses upsert logic: update existing record if same wallet/month/year, else create new
    const waqfWallets = [
      { name: "رعاية الوقف", percentage: 5 },
      { name: "وقف مسجد الأبيض", percentage: 14.8259375 },
      { name: "وقف المسجد الإسلامي", percentage: 19.76791667 }
    ];

    for (const wallet of waqfWallets) {
      const newAmount = Number(payment.amount) * (wallet.percentage / 100);
      if (newAmount > 0) {
        const description = `distribution_for ${wallet.name} for ${payment.month} ${payment.year}`;
        
        // Check if a distribution expense already exists for this wallet/month/year
        const [existingExpense] = await db
          .select()
          .from(expenses)
          .where(
            and(
              eq(expenses.walletType, wallet.name),
              eq(expenses.month, payment.month),
              eq(expenses.year, payment.year),
              sql`${expenses.description} LIKE 'distribution_for%'`
            )
          );

        if (existingExpense) {
          // Update existing expense by adding new amount
          const updatedAmount = (Number(existingExpense.amount) + newAmount).toFixed(2);
          await db
            .update(expenses)
            .set({ amount: updatedAmount })
            .where(eq(expenses.id, existingExpense.id));
        } else {
          // Create new expense record
          await db.insert(expenses).values({
            userId: "system",
            amount: newAmount.toFixed(2),
            description: description,
            status: "allocated",
            walletType: wallet.name,
            month: payment.month,
            year: payment.year,
            date: new Date()
          } as any);
        }
      }
    }

    // Invalidate caches to ensure UI updates immediately
    // Note: Since we're in the storage layer, we don't have access to queryClient,
    // but the next frontend request will get fresh data.
    return payment;
  }

  async updatePayment(id: number, updates: Partial<InsertPayment>): Promise<Payment> {
    const [updated] = await db
      .update(payments)
      .set(updates)
      .where(eq(payments.id, id))
      .returning();
    return updated;
  }

  async deletePayment(id: number): Promise<void> {
    const [payment] = await db.select().from(payments).where(eq(payments.id, id));
    if (!payment) throw new Error("Payment not found");

    const waqfWallets = [
      { name: "رعاية الوقف", percentage: 5 },
      { name: "وقف مسجد الأبيض", percentage: 14.8259375 },
      { name: "وقف المسجد الإسلامي", percentage: 19.76791667 }
    ];

    for (const wallet of waqfWallets) {
      const amountToSubtract = Number(payment.amount) * (wallet.percentage / 100);
      if (amountToSubtract > 0) {
        const [existingExpense] = await db
          .select()
          .from(expenses)
          .where(
            and(
              eq(expenses.walletType, wallet.name),
              eq(expenses.month, payment.month),
              eq(expenses.year, payment.year),
              sql`${expenses.description} LIKE 'distribution_for%'`
            )
          );

        if (existingExpense) {
          const newAmount = Number(existingExpense.amount) - amountToSubtract;
          if (newAmount <= 0.01) {
            await db.delete(expenses).where(eq(expenses.id, existingExpense.id));
          } else {
            await db
              .update(expenses)
              .set({ amount: newAmount.toFixed(2) })
              .where(eq(expenses.id, existingExpense.id));
          }
        }
      }
    }

    await db.delete(payments).where(eq(payments.id, id));
  }

  // Expenses
  async getExpenses(): Promise<Expense[]> {
    return await db.select().from(expenses).orderBy(desc(expenses.createdAt));
  }

  async createExpense(insertExpense: InsertExpense): Promise<Expense> {
    const [expense] = await db.insert(expenses).values(insertExpense).returning();
    return expense;
  }

  async updateExpense(id: number, updates: Partial<InsertExpense>): Promise<Expense> {
    const [updated] = await db.update(expenses).set(updates).where(eq(expenses.id, id)).returning();
    return updated;
  }

  async deleteExpense(id: number): Promise<void> {
    await db.delete(expenses).where(eq(expenses.id, id));
  }

  // Wallets
  async getWallets(): Promise<WalletEntity[]> {
    return await db.select().from(wallets);
  }

  async createWallet(insertWallet: InsertWallet): Promise<WalletEntity> {
    const [wallet] = await db.insert(wallets).values(insertWallet).returning();
    return wallet;
  }

  // Shareholders
  async getShareholders(): Promise<Shareholder[]> {
    return await db.select().from(shareholders);
  }

  async createShareholder(insertShareholder: InsertShareholder): Promise<Shareholder> {
    const [shareholder] = await db.insert(shareholders).values(insertShareholder).returning();
    return shareholder;
  }

  // Distributions
  async getDistributions(): Promise<Distribution[]> {
    return await db.select().from(distributions).orderBy(desc(distributions.createdAt));
  }

  async createDistribution(insertDistribution: InsertDistribution): Promise<Distribution> {
    const [distribution] = await db.insert(distributions).values(insertDistribution).returning();
    
    // Automatically create/update expense records (top-ups) for waqf wallets
    // Uses upsert logic: update existing record if same wallet/month/year, else create new
    const waqfNames = ["رعاية الوقف", "وقف مسجد الأبيض", "وقف المسجد الإسلامي"];
    const distData = Array.isArray(insertDistribution.distributionData) 
      ? insertDistribution.distributionData 
      : JSON.parse(insertDistribution.distributionData as string);

    for (const item of distData) {
      if (waqfNames.includes(item.name) && Number(item.amount) > 0) {
        const newAmount = Number(item.amount);
        const description = `distribution_for ${item.name} for ${insertDistribution.month} ${insertDistribution.year}`;
        
        // Check if a distribution expense already exists for this wallet/month/year
        const [existingExpense] = await db
          .select()
          .from(expenses)
          .where(
            and(
              eq(expenses.walletType, item.name),
              eq(expenses.month, insertDistribution.month),
              eq(expenses.year, Number(insertDistribution.year)),
              sql`${expenses.description} LIKE 'distribution_for%'`
            )
          );

        if (existingExpense) {
          // Update existing expense by adding new amount
          const updatedAmount = (Number(existingExpense.amount) + newAmount).toFixed(2);
          await db
            .update(expenses)
            .set({ amount: updatedAmount })
            .where(eq(expenses.id, existingExpense.id));
        } else {
          // Create new expense record
          await db.insert(expenses).values({
            userId: "system",
            amount: newAmount.toFixed(2),
            description: description,
            status: "allocated",
            walletType: item.name,
            month: insertDistribution.month,
            year: Number(insertDistribution.year),
            date: new Date()
          } as any);
        }
      }
    }

    return distribution;
  }

  // Stats
  async getDashboardStats(): Promise<DashboardStats> {
    const allStores = await this.getStores();
    const [totalStoresResult] = await db.select({ count: sql<number>`count(*)` }).from(stores);
    const [activeStoresResult] = await db.select({ count: sql<number>`count(*)` }).from(stores).where(eq(stores.isActive, true));
    
    const currentMonth = new Date().toLocaleString('default', { month: 'long' });
    const currentYear = new Date().getFullYear();
    
    const [collectedResult] = await db
      .select({ total: sql<number>`sum(${payments.amount})` })
      .from(payments)
      .where(and(eq(payments.month, currentMonth), eq(payments.year, currentYear)));

    const [expectedResult] = await db
      .select({ total: sql<number>`sum(${stores.monthlyRent})` })
      .from(stores)
      .where(eq(stores.isActive, true));

    const totalCollected = Number(collectedResult?.total || 0);
    const expectedRent = Number(expectedResult?.total || 0);
    const collectionPercentage = expectedRent > 0 ? (totalCollected / expectedRent) * 100 : 0;

    const recentPayments = await db.select().from(payments).orderBy(desc(payments.createdAt)).limit(5);

    return {
      totalStores: Number(totalStoresResult?.count || 0),
      activeStores: Number(activeStoresResult?.count || 0),
      totalCollectedThisMonth: totalCollected,
      expectedMonthlyRent: expectedRent,
      collectionPercentage: Math.round(collectionPercentage),
      recentPayments,
      stores: allStores
    };
  }

  // Admin: Clear all data (preserves users)
  async clearAllData(): Promise<void> {
    // Delete in order to respect foreign key constraints
    await db.delete(distributions);
    await db.delete(expenses);
    await db.delete(payments);
    await db.delete(stores);
    await db.delete(shareholders);
    await db.delete(wallets);
  }
}

export const storage = new DatabaseStorage();

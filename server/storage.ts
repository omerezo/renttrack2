import { db } from "./db";
import {
  stores,
  payments,
  expenses,
  shareholders,
  distributions,
  wallets,
  bankAccounts,
  bankAccountConnections,
  bankTransactions,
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
  type InsertWallet,
  type BankAccount,
  type InsertBankAccount,
  type BankAccountConnection,
  type BankTransaction,
  type InsertBankTransaction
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
  getWallet(id: number): Promise<WalletEntity | undefined>;
  createWallet(wallet: InsertWallet): Promise<WalletEntity>;
  updateWallet(id: number, data: Partial<InsertWallet>): Promise<WalletEntity>;
  deleteWallet(id: number): Promise<void>;

  // Shareholders
  getShareholders(): Promise<Shareholder[]>;
  createShareholder(shareholder: InsertShareholder): Promise<Shareholder>;

  // Distributions
  getDistributions(): Promise<Distribution[]>;
  createDistribution(distribution: InsertDistribution): Promise<Distribution>;

  // Bank Accounts
  getBankAccounts(): Promise<BankAccount[]>;
  getBankAccount(id: number): Promise<BankAccount | undefined>;
  createBankAccount(account: InsertBankAccount): Promise<BankAccount>;
  updateBankAccount(id: number, updates: Partial<InsertBankAccount>): Promise<BankAccount>;
  deleteBankAccount(id: number): Promise<void>;

  // Bank Account Connections (multi-source)
  getBankAccountConnections(bankAccountId: number): Promise<BankAccountConnection[]>;
  getAllBankAccountConnections(): Promise<BankAccountConnection[]>;
  addBankAccountConnection(bankAccountId: number, source: string): Promise<BankAccountConnection>;
  removeBankAccountConnection(bankAccountId: number, source: string): Promise<void>;

  // Bank Transactions
  getBankTransactions(bankAccountId: number): Promise<BankTransaction[]>;
  createBankTransaction(transaction: InsertBankTransaction): Promise<BankTransaction>;
  updateBankTransaction(id: number, data: Partial<InsertBankTransaction>): Promise<BankTransaction>;
  deleteBankTransaction(id: number): Promise<void>;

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

  async getWallet(id: number): Promise<WalletEntity | undefined> {
    const [wallet] = await db.select().from(wallets).where(eq(wallets.id, id));
    return wallet;
  }

  async createWallet(insertWallet: InsertWallet): Promise<WalletEntity> {
    const [wallet] = await db.insert(wallets).values(insertWallet).returning();
    return wallet;
  }

  async updateWallet(id: number, data: Partial<InsertWallet>): Promise<WalletEntity> {
    const [updated] = await db.update(wallets).set(data).where(eq(wallets.id, id)).returning();
    return updated;
  }

  async deleteWallet(id: number): Promise<void> {
    await db.delete(wallets).where(eq(wallets.id, id));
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
    // Distribution expense records are managed solely by createPayment() to prevent double-counting.
    // The distribution calculator is read-only and does not modify expense data.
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

  // Bank Accounts
  async getBankAccounts(): Promise<BankAccount[]> {
    return await db.select().from(bankAccounts).orderBy(desc(bankAccounts.createdAt));
  }

  async getBankAccount(id: number): Promise<BankAccount | undefined> {
    const [account] = await db.select().from(bankAccounts).where(eq(bankAccounts.id, id));
    return account;
  }

  async createBankAccount(insertAccount: InsertBankAccount): Promise<BankAccount> {
    const [account] = await db.insert(bankAccounts).values(insertAccount).returning();
    return account;
  }

  async updateBankAccount(id: number, updates: Partial<InsertBankAccount>): Promise<BankAccount> {
    const [updated] = await db.update(bankAccounts).set(updates).where(eq(bankAccounts.id, id)).returning();
    return updated;
  }

  async deleteBankAccount(id: number): Promise<void> {
    await db.delete(bankAccounts).where(eq(bankAccounts.id, id));
  }

  async getBankAccountConnections(bankAccountId: number): Promise<BankAccountConnection[]> {
    return await db.select().from(bankAccountConnections).where(eq(bankAccountConnections.bankAccountId, bankAccountId)).orderBy(bankAccountConnections.createdAt);
  }

  async getAllBankAccountConnections(): Promise<BankAccountConnection[]> {
    return await db.select().from(bankAccountConnections).orderBy(bankAccountConnections.createdAt);
  }

  async addBankAccountConnection(bankAccountId: number, source: string): Promise<BankAccountConnection> {
    const existing = await db.select().from(bankAccountConnections).where(eq(bankAccountConnections.source, source));
    if (existing.length > 0) {
      throw new Error(`Source "${source}" is already connected to another bank account`);
    }
    const existingForAccount = await db.select().from(bankAccountConnections).where(
      and(eq(bankAccountConnections.bankAccountId, bankAccountId), eq(bankAccountConnections.source, source))
    );
    if (existingForAccount.length > 0) {
      throw new Error(`Source "${source}" is already connected to this account`);
    }
    const [connection] = await db.insert(bankAccountConnections).values({ bankAccountId, source }).returning();
    return connection;
  }

  async removeBankAccountConnection(bankAccountId: number, source: string): Promise<void> {
    await db.delete(bankAccountConnections).where(
      and(eq(bankAccountConnections.bankAccountId, bankAccountId), eq(bankAccountConnections.source, source))
    );
  }

  // Bank Transactions
  async getBankTransactions(bankAccountId: number): Promise<BankTransaction[]> {
    return await db.select().from(bankTransactions).where(eq(bankTransactions.bankAccountId, bankAccountId)).orderBy(desc(bankTransactions.date));
  }

  async createBankTransaction(insertTransaction: InsertBankTransaction): Promise<BankTransaction> {
    const [transaction] = await db.insert(bankTransactions).values(insertTransaction).returning();
    return transaction;
  }

  async updateBankTransaction(id: number, data: Partial<InsertBankTransaction>): Promise<BankTransaction> {
    const [updated] = await db.update(bankTransactions).set(data).where(eq(bankTransactions.id, id)).returning();
    return updated;
  }

  async deleteBankTransaction(id: number): Promise<void> {
    await db.delete(bankTransactions).where(eq(bankTransactions.id, id));
  }

  // Admin: Clear all data (preserves users)
  async clearAllData(): Promise<void> {
    await db.delete(bankTransactions);
    await db.delete(bankAccountConnections);
    await db.delete(bankAccounts);
    await db.delete(distributions);
    await db.delete(expenses);
    await db.delete(payments);
    await db.delete(stores);
    await db.delete(shareholders);
    await db.delete(wallets);
  }
}

export const storage = new DatabaseStorage();

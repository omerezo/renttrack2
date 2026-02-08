import { pgTable, text, serial, integer, boolean, timestamp, numeric, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";
import { users } from "./models/auth";

// Export Auth Models
export * from "./models/auth";

// === TABLE DEFINITIONS ===

export const stores = pgTable("stores", {
  id: serial("id").primaryKey(),
  storeId: text("store_id").notNull(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  tenantName: text("tenant_name").notNull(),
  monthlyRent: numeric("monthly_rent").notNull(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const payments = pgTable("payments", {
  id: serial("id").primaryKey(),
  storeId: integer("store_id").notNull().references(() => stores.id),
  collectorId: text("collector_id").notNull(), // References users.id from auth
  month: text("month").notNull(), // e.g., "January"
  year: integer("year").notNull(),
  amount: numeric("amount").notNull(),
  rentAtTime: numeric("rent_at_time"), // Snapshot of monthly rent when payment was made
  paymentMethod: text("payment_method").notNull(), // "Cash", "Bank Transfer", etc.
  receiptUrl: text("receipt_url"), // Object storage path
  remarks: text("remarks"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const expenses = pgTable("expenses", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(), // References users.id from auth
  amount: numeric("amount").notNull(),
  description: text("description").notNull(),
  status: text("status").default("allocated"), // 'allocated' | 'consumed'
  walletType: text("wallet_type").default("general"), // 'general' | 'رعاية الوقف' | 'وقف مسجد الأبيض' | 'وقف المسجد الإسلامي' | custom names
  month: text("month"), // Optional for automatic distributions
  year: integer("year"), // Optional for automatic distributions
  date: timestamp("date").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const wallets = pgTable("wallets", {
  id: serial("id").primaryKey(),
  name: text("name").notNull().unique(),
  isCustom: boolean("is_custom").default(true),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertWalletSchema = createInsertSchema(wallets).omit({ id: true, createdAt: true });
export type WalletEntity = typeof wallets.$inferSelect;
export type InsertWallet = z.infer<typeof insertWalletSchema>;

export const shareholders = pgTable("shareholders", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sharePercentage: numeric("share_percentage").notNull(), // e.g., 25.5 for 25.5%
  createdAt: timestamp("created_at").defaultNow(),
});

export const distributions = pgTable("distributions", {
  id: serial("id").primaryKey(),
  month: text("month").notNull(),
  year: integer("year").notNull(),
  totalCollected: numeric("total_collected").notNull(),
  distributionData: jsonb("distribution_data").notNull(), // Snapshot of who got what: [{name, amount, percentage}]
  createdAt: timestamp("created_at").defaultNow(),
});

export const bankAccounts = pgTable("bank_accounts", {
  id: serial("id").primaryKey(),
  bankName: text("bank_name").notNull(),
  accountNumber: text("account_number").notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const bankAccountConnections = pgTable("bank_account_connections", {
  id: serial("id").primaryKey(),
  bankAccountId: integer("bank_account_id").notNull().references(() => bankAccounts.id, { onDelete: "cascade" }),
  source: text("source").notNull(), // "main" | wallet name (e.g. "رعاية الوقف")
  createdAt: timestamp("created_at").defaultNow(),
});

export const bankTransactions = pgTable("bank_transactions", {
  id: serial("id").primaryKey(),
  bankAccountId: integer("bank_account_id").notNull().references(() => bankAccounts.id, { onDelete: "cascade" }),
  type: text("type").notNull(), // 'deposit' | 'withdrawal'
  amount: numeric("amount").notNull(),
  description: text("description").notNull(),
  date: timestamp("date").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// === RELATIONS ===
export const storesRelations = relations(stores, ({ many }) => ({
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  store: one(stores, {
    fields: [payments.storeId],
    references: [stores.id],
  }),
}));

export const bankAccountsRelations = relations(bankAccounts, ({ many }) => ({
  transactions: many(bankTransactions),
  connections: many(bankAccountConnections),
}));

export const bankAccountConnectionsRelations = relations(bankAccountConnections, ({ one }) => ({
  bankAccount: one(bankAccounts, {
    fields: [bankAccountConnections.bankAccountId],
    references: [bankAccounts.id],
  }),
}));

export const bankTransactionsRelations = relations(bankTransactions, ({ one }) => ({
  bankAccount: one(bankAccounts, {
    fields: [bankTransactions.bankAccountId],
    references: [bankAccounts.id],
  }),
}));

// === BASE SCHEMAS ===
export const insertStoreSchema = createInsertSchema(stores).omit({ id: true, createdAt: true });
export const insertPaymentSchema = createInsertSchema(payments).omit({ id: true, createdAt: true });
export const insertExpenseSchema = createInsertSchema(expenses).omit({ id: true, createdAt: true });
export const insertShareholderSchema = createInsertSchema(shareholders).omit({ id: true, createdAt: true });
export const insertDistributionSchema = createInsertSchema(distributions).omit({ id: true, createdAt: true });
export const insertBankAccountSchema = createInsertSchema(bankAccounts).omit({ id: true, createdAt: true });
export const insertBankAccountConnectionSchema = createInsertSchema(bankAccountConnections).omit({ id: true, createdAt: true });
export const insertBankTransactionSchema = createInsertSchema(bankTransactions).omit({ id: true, createdAt: true });

// === EXPLICIT API CONTRACT TYPES ===

// Stores
export type Store = typeof stores.$inferSelect;
export type InsertStore = z.infer<typeof insertStoreSchema>;
export type CreateStoreRequest = InsertStore;
export type UpdateStoreRequest = Partial<InsertStore>;

// Payments
export type Payment = typeof payments.$inferSelect;
export type InsertPayment = z.infer<typeof insertPaymentSchema>;
export type CreatePaymentRequest = InsertPayment;
export type UpdatePaymentRequest = Partial<InsertPayment>;

// Expenses
export type Expense = typeof expenses.$inferSelect;
export type InsertExpense = z.infer<typeof insertExpenseSchema>;
export type CreateExpenseRequest = InsertExpense;
export type UpdateExpenseRequest = Partial<InsertExpense>;

// Shareholders
export type Shareholder = typeof shareholders.$inferSelect;
export type InsertShareholder = z.infer<typeof insertShareholderSchema>;

// Distributions
export type Distribution = typeof distributions.$inferSelect;
export type InsertDistribution = z.infer<typeof insertDistributionSchema>;

// Bank Accounts
export type BankAccount = typeof bankAccounts.$inferSelect;
export type InsertBankAccount = z.infer<typeof insertBankAccountSchema>;

// Bank Account Connections
export type BankAccountConnection = typeof bankAccountConnections.$inferSelect;
export type InsertBankAccountConnection = z.infer<typeof insertBankAccountConnectionSchema>;

// Bank Transactions
export type BankTransaction = typeof bankTransactions.$inferSelect;
export type InsertBankTransaction = z.infer<typeof insertBankTransactionSchema>;

// Dashboard Stats
export interface DashboardStats {
  totalStores: number;
  activeStores: number;
  totalCollectedThisMonth: number;
  expectedMonthlyRent: number;
  collectionPercentage: number;
  recentPayments: Payment[];
  stores?: Store[];
}

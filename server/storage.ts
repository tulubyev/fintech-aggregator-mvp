import { 
  users, 
  bankConnections, 
  accounts, 
  transactions, 
  savingsGoals, 
  budgets,
  aiChatSessions,
  familyGroups,
  familyGroupMembers,
  type User, 
  type InsertUser,
  type BankConnection,
  type InsertBankConnection,
  type Account,
  type InsertAccount,
  type Transaction,
  type InsertTransaction,
  type SavingsGoal,
  type InsertSavingsGoal,
  type Budget,
  type InsertBudget,
  type AiChatSession,
  type InsertAiChatSession,
  type FamilyGroup,
  type InsertFamilyGroup,
  type FamilyGroupMember,
  type InsertFamilyGroupMember
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, gte, lte, sum, sql } from "drizzle-orm";

export interface IStorage {
  // User operations
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByPhone(phone: string): Promise<User | undefined>;
  getUserByIdentifier(identifier: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User | undefined>;

  // Bank connection operations
  getBankConnections(userId: string): Promise<BankConnection[]>;
  createBankConnection(connection: InsertBankConnection): Promise<BankConnection>;
  updateBankConnection(id: string, updates: Partial<BankConnection>): Promise<BankConnection | undefined>;

  // Account operations
  getAccounts(userId: string): Promise<Account[]>;
  getAccountsByBank(bankConnectionId: string): Promise<Account[]>;
  createAccount(account: InsertAccount): Promise<Account>;
  updateAccount(id: string, updates: Partial<Account>): Promise<Account | undefined>;

  // Transaction operations
  getTransactions(userId: string, limit?: number): Promise<Transaction[]>;
  getTransactionsByAccount(accountId: string, limit?: number): Promise<Transaction[]>;
  getTransactionsByCategory(userId: string, category: string, fromDate?: Date, toDate?: Date): Promise<Transaction[]>;
  createTransaction(transaction: InsertTransaction): Promise<Transaction>;
  updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined>;

  // Savings goal operations
  getSavingsGoals(userId: string): Promise<SavingsGoal[]>;
  createSavingsGoal(goal: InsertSavingsGoal): Promise<SavingsGoal>;
  updateSavingsGoal(id: string, updates: Partial<SavingsGoal>): Promise<SavingsGoal | undefined>;

  // Budget operations
  getBudgets(userId: string, month: number, year: number): Promise<Budget[]>;
  createBudget(budget: InsertBudget): Promise<Budget>;
  updateBudget(id: string, updates: Partial<Budget>): Promise<Budget | undefined>;

  // Analytics
  getMonthlySpendingByCategory(userId: string, month: number, year: number): Promise<{category: string, total: string}[]>;
  getTotalBalance(userId: string): Promise<string>;
  getMonthlyIncome(userId: string, month: number, year: number): Promise<string>;
  getMonthlyExpenses(userId: string, month: number, year: number): Promise<string>;

  // AI Chat operations
  getAiChatSessions(userId: string): Promise<AiChatSession[]>;
  createAiChatSession(session: InsertAiChatSession): Promise<AiChatSession>;
  updateAiChatSession(id: string, updates: Partial<AiChatSession>): Promise<AiChatSession | undefined>;

  // Family Group operations
  getFamilyGroupsByAdmin(adminUserId: string): Promise<FamilyGroup[]>;
  createFamilyGroup(group: InsertFamilyGroup): Promise<FamilyGroup>;
  addFamilyGroupMember(member: InsertFamilyGroupMember): Promise<FamilyGroupMember>;
  
  // Helper methods for testing
  getAccountsByUser(userId: string): Promise<Account[]>;
  getTransactionsByUser(userId: string): Promise<Transaction[]>;
  deleteUserData(userId: string): Promise<void>;

  // ESIA methods
  getUserBySnils?(snils: string): Promise<User | undefined>;
  getUserByEsiaOid?(esiaOid: string): Promise<User | undefined>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByPhone(phone: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.phone, phone));
    return user || undefined;
  }

  async getUserBySnils(snils: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.snils, snils));
    return user || undefined;
  }

  async getUserByEsiaOid(esiaOid: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.esiaOid, esiaOid));
    return user || undefined;
  }

  async getUserByIdentifier(identifier: string): Promise<User | undefined> {
    // Try to determine if identifier is email or phone
    if (identifier.includes('@')) {
      return this.getUserByEmail(identifier);
    } else {
      return this.getUserByPhone(identifier);
    }
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<Omit<User, 'id' | 'createdAt'>>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  async getBankConnections(userId: string): Promise<BankConnection[]> {
    return await db
      .select()
      .from(bankConnections)
      .where(eq(bankConnections.userId, userId))
      .orderBy(desc(bankConnections.createdAt));
  }

  async createBankConnection(connection: InsertBankConnection): Promise<BankConnection> {
    const [bankConnection] = await db
      .insert(bankConnections)
      .values(connection)
      .returning();
    return bankConnection;
  }

  async updateBankConnection(id: string, updates: Partial<BankConnection>): Promise<BankConnection | undefined> {
    const [bankConnection] = await db
      .update(bankConnections)
      .set(updates)
      .where(eq(bankConnections.id, id))
      .returning();
    return bankConnection || undefined;
  }

  async getAccounts(userId: string): Promise<Account[]> {
    return await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.isActive, true)));
  }

  async getAccountsByBank(bankConnectionId: string): Promise<Account[]> {
    return await db
      .select()
      .from(accounts)
      .where(eq(accounts.bankConnectionId, bankConnectionId));
  }

  async createAccount(account: InsertAccount): Promise<Account> {
    const [newAccount] = await db
      .insert(accounts)
      .values(account)
      .returning();
    return newAccount;
  }

  async updateAccount(id: string, updates: Partial<Account>): Promise<Account | undefined> {
    const [account] = await db
      .update(accounts)
      .set({ ...updates, lastUpdatedAt: new Date() })
      .where(eq(accounts.id, id))
      .returning();
    return account || undefined;
  }

  async getTransactions(userId: string, limit = 50): Promise<Transaction[]> {
    return await db
      .select()
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .orderBy(desc(transactions.transactionDate))
      .limit(limit);
  }

  async getTransactionsByAccount(accountId: string, limit = 50): Promise<Transaction[]> {
    return await db
      .select()
      .from(transactions)
      .where(eq(transactions.accountId, accountId))
      .orderBy(desc(transactions.transactionDate))
      .limit(limit);
  }

  async getTransactionsByCategory(userId: string, category: string, fromDate?: Date, toDate?: Date): Promise<Transaction[]> {
    let query = db
      .select()
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.category, category)));

    if (fromDate && toDate) {
      query = query.where(and(
        eq(transactions.userId, userId),
        eq(transactions.category, category),
        gte(transactions.transactionDate, fromDate),
        lte(transactions.transactionDate, toDate)
      ));
    }

    return await query.orderBy(desc(transactions.transactionDate));
  }

  async createTransaction(transaction: InsertTransaction): Promise<Transaction> {
    const [newTransaction] = await db
      .insert(transactions)
      .values(transaction)
      .returning();
    return newTransaction;
  }

  async updateTransaction(id: string, updates: Partial<Transaction>): Promise<Transaction | undefined> {
    const [transaction] = await db
      .update(transactions)
      .set(updates)
      .where(eq(transactions.id, id))
      .returning();
    return transaction || undefined;
  }

  async getSavingsGoals(userId: string): Promise<SavingsGoal[]> {
    return await db
      .select()
      .from(savingsGoals)
      .where(and(eq(savingsGoals.userId, userId), eq(savingsGoals.isActive, true)))
      .orderBy(desc(savingsGoals.createdAt));
  }

  async createSavingsGoal(goal: InsertSavingsGoal): Promise<SavingsGoal> {
    const [savingsGoal] = await db
      .insert(savingsGoals)
      .values(goal)
      .returning();
    return savingsGoal;
  }

  async updateSavingsGoal(id: string, updates: Partial<SavingsGoal>): Promise<SavingsGoal | undefined> {
    const [savingsGoal] = await db
      .update(savingsGoals)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(savingsGoals.id, id))
      .returning();
    return savingsGoal || undefined;
  }

  async getBudgets(userId: string, month: number, year: number): Promise<Budget[]> {
    return await db
      .select()
      .from(budgets)
      .where(and(
        eq(budgets.userId, userId),
        eq(budgets.month, month),
        eq(budgets.year, year),
        eq(budgets.isActive, true)
      ));
  }

  async createBudget(budget: InsertBudget): Promise<Budget> {
    const [newBudget] = await db
      .insert(budgets)
      .values(budget)
      .returning();
    return newBudget;
  }

  async updateBudget(id: string, updates: Partial<Budget>): Promise<Budget | undefined> {
    const [budget] = await db
      .update(budgets)
      .set(updates)
      .where(eq(budgets.id, id))
      .returning();
    return budget || undefined;
  }

  async getMonthlySpendingByCategory(userId: string, month: number, year: number): Promise<{category: string, total: string}[]> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const results = await db
      .select({
        category: transactions.category,
        total: sum(transactions.amount).as('total')
      })
      .from(transactions)
      .where(and(
        eq(transactions.userId, userId),
        gte(transactions.transactionDate, startDate),
        lte(transactions.transactionDate, endDate),
        sql`${transactions.amount} < 0` // Only expenses
      ))
      .groupBy(transactions.category)
      .orderBy(desc(sql`total`));

    return results.map(r => ({
      category: r.category || 'Без категории',
      total: r.total || '0'
    }));
  }

  async getTotalBalance(userId: string): Promise<string> {
    const result = await db
      .select({
        total: sum(accounts.balance).as('total')
      })
      .from(accounts)
      .where(and(eq(accounts.userId, userId), eq(accounts.isActive, true)));

    return result[0]?.total || "0";
  }

  async getMonthlyIncome(userId: string, month: number, year: number): Promise<string> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const result = await db
      .select({
        total: sum(transactions.amount).as('total')
      })
      .from(transactions)
      .where(and(
        eq(transactions.userId, userId),
        gte(transactions.transactionDate, startDate),
        lte(transactions.transactionDate, endDate),
        sql`${transactions.amount} > 0` // Only income
      ));

    return result[0]?.total || "0";
  }

  async getMonthlyExpenses(userId: string, month: number, year: number): Promise<string> {
    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0, 23, 59, 59);

    const result = await db
      .select({
        total: sum(sql`ABS(${transactions.amount})`).as('total')
      })
      .from(transactions)
      .where(and(
        eq(transactions.userId, userId),
        gte(transactions.transactionDate, startDate),
        lte(transactions.transactionDate, endDate),
        sql`${transactions.amount} < 0` // Only expenses
      ));

    return result[0]?.total || "0";
  }

  async getAiChatSessions(userId: string): Promise<AiChatSession[]> {
    return await db
      .select()
      .from(aiChatSessions)
      .where(eq(aiChatSessions.userId, userId))
      .orderBy(desc(aiChatSessions.updatedAt));
  }

  async createAiChatSession(session: InsertAiChatSession): Promise<AiChatSession> {
    const [aiSession] = await db
      .insert(aiChatSessions)
      .values(session)
      .returning();
    return aiSession;
  }

  async updateAiChatSession(id: string, updates: Partial<AiChatSession>): Promise<AiChatSession | undefined> {
    const [aiSession] = await db
      .update(aiChatSessions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(aiChatSessions.id, id))
      .returning();
    return aiSession || undefined;
  }

  // Family Group operations
  async getFamilyGroupsByAdmin(adminUserId: string): Promise<FamilyGroup[]> {
    return await db
      .select()
      .from(familyGroups)
      .where(eq(familyGroups.adminUserId, adminUserId))
      .orderBy(desc(familyGroups.createdAt));
  }

  async createFamilyGroup(group: InsertFamilyGroup): Promise<FamilyGroup> {
    const [familyGroup] = await db
      .insert(familyGroups)
      .values(group)
      .returning();
    return familyGroup;
  }

  async addFamilyGroupMember(member: InsertFamilyGroupMember): Promise<FamilyGroupMember> {
    const [groupMember] = await db
      .insert(familyGroupMembers)
      .values(member)
      .returning();
    return groupMember;
  }

  // Helper methods for testing
  async getAccountsByUser(userId: string): Promise<Account[]> {
    return this.getAccounts(userId);
  }

  async getTransactionsByUser(userId: string): Promise<Transaction[]> {
    return this.getTransactions(userId);
  }

  async deleteUserData(userId: string): Promise<void> {
    // Delete in correct order to respect foreign key constraints
    await db.delete(transactions).where(eq(transactions.userId, userId));
    await db.delete(budgets).where(eq(budgets.userId, userId));
    await db.delete(savingsGoals).where(eq(savingsGoals.userId, userId));
    await db.delete(aiChatSessions).where(eq(aiChatSessions.userId, userId));
    await db.delete(accounts).where(eq(accounts.userId, userId));
    await db.delete(bankConnections).where(eq(bankConnections.userId, userId));
    await db.delete(familyGroupMembers).where(eq(familyGroupMembers.userId, userId));
    await db.delete(familyGroups).where(eq(familyGroups.adminUserId, userId));
    await db.delete(users).where(eq(users.id, userId));
  }
}

export const storage = new DatabaseStorage();

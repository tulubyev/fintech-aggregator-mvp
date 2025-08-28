import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, jsonb, uuid, index } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email", { length: 255 }).unique(),
  passwordHash: text("password_hash").notNull(),
  firstName: varchar("first_name", { length: 100 }).notNull(),
  lastName: varchar("last_name", { length: 100 }).notNull(),
  middleName: varchar("middle_name", { length: 100 }),
  phone: varchar("phone", { length: 20 }).notNull().unique(),
  birthDate: timestamp("birth_date"),
  gender: varchar("gender", { length: 1 }), // M, F
  snils: varchar("snils", { length: 14 }).unique(),
  inn: varchar("inn", { length: 12 }).unique(),
  esiaOid: varchar("esia_oid", { length: 50 }).unique(),
  role: varchar("role", { length: 20 }).default("personal"), // personal, family_admin, family_member, business
  planType: varchar("plan_type", { length: 20 }).default("free"), // free, premium, family, business
  isVerified: boolean("is_verified").default(false),
  verificationMethod: varchar("verification_method", { length: 20 }), // phone, email, esia
  twoFactorEnabled: boolean("two_factor_enabled").default(false),
  twoFactorSecret: varchar("two_factor_secret", { length: 32 }),
  twoFactorBackupCodes: text("two_factor_backup_codes").array(),
  smsCodeExpiry: timestamp("sms_code_expiry"),
  smsCode: varchar("sms_code", { length: 6 }),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  emailIdx: index("email_idx").on(table.email),
}));

export const bankConnections = pgTable("bank_connections", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  bankCode: varchar("bank_code", { length: 50 }).notNull(), // sberbank, vtb, tinkoff
  bankName: varchar("bank_name", { length: 100 }).notNull(),
  accessToken: text("access_token"), // encrypted
  refreshToken: text("refresh_token"), // encrypted
  consentId: varchar("consent_id", { length: 100 }),
  status: varchar("status", { length: 20 }).default("active"), // active, expired, revoked
  lastSyncAt: timestamp("last_sync_at"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  userBankIdx: index("user_bank_idx").on(table.userId, table.bankCode),
}));

export const accounts = pgTable("accounts", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  bankConnectionId: uuid("bank_connection_id").references(() => bankConnections.id).notNull(),
  externalAccountId: varchar("external_account_id", { length: 100 }).notNull(),
  accountType: varchar("account_type", { length: 50 }).notNull(), // checking, savings, credit
  accountName: varchar("account_name", { length: 100 }).notNull(),
  balance: decimal("balance", { precision: 15, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("RUB"),
  isActive: boolean("is_active").default(true),
  lastUpdatedAt: timestamp("last_updated_at").defaultNow(),
}, (table) => ({
  userAccountIdx: index("user_account_idx").on(table.userId),
  bankAccountIdx: index("bank_account_idx").on(table.bankConnectionId),
}));

export const transactions = pgTable("transactions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  accountId: uuid("account_id").references(() => accounts.id).notNull(),
  externalTransactionId: varchar("external_transaction_id", { length: 100 }),
  amount: decimal("amount", { precision: 15, scale: 2 }).notNull(),
  currency: varchar("currency", { length: 3 }).default("RUB"),
  description: text("description").notNull(),
  merchant: varchar("merchant", { length: 200 }),
  category: varchar("category", { length: 50 }),
  subcategory: varchar("subcategory", { length: 50 }),
  transactionDate: timestamp("transaction_date").notNull(),
  processingDate: timestamp("processing_date").defaultNow(),
  isRecurring: boolean("is_recurring").default(false),
  metadata: jsonb("metadata"), // additional transaction data
}, (table) => ({
  userTransactionIdx: index("user_transaction_idx").on(table.userId, table.transactionDate),
  accountTransactionIdx: index("account_transaction_idx").on(table.accountId),
  categoryIdx: index("category_idx").on(table.category),
}));

export const savingsGoals = pgTable("savings_goals", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  name: varchar("name", { length: 100 }).notNull(),
  description: text("description"),
  targetAmount: decimal("target_amount", { precision: 15, scale: 2 }).notNull(),
  currentAmount: decimal("current_amount", { precision: 15, scale: 2 }).default("0"),
  targetDate: timestamp("target_date"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userGoalIdx: index("user_goal_idx").on(table.userId),
}));

export const budgets = pgTable("budgets", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  category: varchar("category", { length: 50 }).notNull(),
  monthlyLimit: decimal("monthly_limit", { precision: 15, scale: 2 }).notNull(),
  currentSpent: decimal("current_spent", { precision: 15, scale: 2 }).default("0"),
  month: integer("month").notNull(), // 1-12
  year: integer("year").notNull(),
  isActive: boolean("is_active").default(true),
}, (table) => ({
  userBudgetIdx: index("user_budget_idx").on(table.userId, table.month, table.year),
}));

export const aiChatSessions = pgTable("ai_chat_sessions", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: uuid("user_id").references(() => users.id).notNull(),
  sessionId: varchar("session_id", { length: 100 }).notNull(),
  messages: jsonb("messages").notNull(), // array of chat messages
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => ({
  userSessionIdx: index("user_session_idx").on(table.userId),
}));

// Family Groups table
export const familyGroups = pgTable("family_groups", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name", { length: 100 }).notNull(),
  adminUserId: uuid("admin_user_id").references(() => users.id).notNull(),
  inviteCode: varchar("invite_code", { length: 10 }).unique(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Family Group Members table
export const familyGroupMembers = pgTable("family_group_members", {
  id: uuid("id").primaryKey().default(sql`gen_random_uuid()`),
  groupId: uuid("group_id").references(() => familyGroups.id).notNull(),
  userId: uuid("user_id").references(() => users.id).notNull(),
  role: varchar("role", { length: 20 }).default("member"), // admin, member, observer
  permissions: jsonb("permissions").default('{}'), // category access, budget limits, etc
  joinedAt: timestamp("joined_at").defaultNow(),
}, (table) => ({
  groupUserIdx: index("group_user_idx").on(table.groupId, table.userId),
}));

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  bankConnections: many(bankConnections),
  accounts: many(accounts),
  transactions: many(transactions),
  savingsGoals: many(savingsGoals),
  budgets: many(budgets),
  aiChatSessions: many(aiChatSessions),
  adminFamilyGroups: many(familyGroups),
  familyGroupMemberships: many(familyGroupMembers),
}));

export const bankConnectionsRelations = relations(bankConnections, ({ one, many }) => ({
  user: one(users, { fields: [bankConnections.userId], references: [users.id] }),
  accounts: many(accounts),
}));

export const accountsRelations = relations(accounts, ({ one, many }) => ({
  user: one(users, { fields: [accounts.userId], references: [users.id] }),
  bankConnection: one(bankConnections, { fields: [accounts.bankConnectionId], references: [bankConnections.id] }),
  transactions: many(transactions),
}));

export const transactionsRelations = relations(transactions, ({ one }) => ({
  user: one(users, { fields: [transactions.userId], references: [users.id] }),
  account: one(accounts, { fields: [transactions.accountId], references: [accounts.id] }),
}));

export const savingsGoalsRelations = relations(savingsGoals, ({ one }) => ({
  user: one(users, { fields: [savingsGoals.userId], references: [users.id] }),
}));

export const budgetsRelations = relations(budgets, ({ one }) => ({
  user: one(users, { fields: [budgets.userId], references: [users.id] }),
}));

export const aiChatSessionsRelations = relations(aiChatSessions, ({ one }) => ({
  user: one(users, { fields: [aiChatSessions.userId], references: [users.id] }),
}));

export const familyGroupsRelations = relations(familyGroups, ({ one, many }) => ({
  admin: one(users, { fields: [familyGroups.adminUserId], references: [users.id] }),
  members: many(familyGroupMembers),
}));

export const familyGroupMembersRelations = relations(familyGroupMembers, ({ one }) => ({
  group: one(familyGroups, { fields: [familyGroupMembers.groupId], references: [familyGroups.id] }),
  user: one(users, { fields: [familyGroupMembers.userId], references: [users.id] }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBankConnectionSchema = createInsertSchema(bankConnections).omit({
  id: true,
  createdAt: true,
});

export const insertAccountSchema = createInsertSchema(accounts).omit({
  id: true,
  lastUpdatedAt: true,
});

export const insertTransactionSchema = createInsertSchema(transactions).omit({
  id: true,
  processingDate: true,
});

export const insertSavingsGoalSchema = createInsertSchema(savingsGoals).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBudgetSchema = createInsertSchema(budgets).omit({
  id: true,
});

export const insertAiChatSessionSchema = createInsertSchema(aiChatSessions).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFamilyGroupSchema = createInsertSchema(familyGroups).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertFamilyGroupMemberSchema = createInsertSchema(familyGroupMembers).omit({
  id: true,
  joinedAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type BankConnection = typeof bankConnections.$inferSelect;
export type InsertBankConnection = z.infer<typeof insertBankConnectionSchema>;
export type Account = typeof accounts.$inferSelect;
export type InsertAccount = z.infer<typeof insertAccountSchema>;
export type Transaction = typeof transactions.$inferSelect;
export type InsertTransaction = z.infer<typeof insertTransactionSchema>;
export type SavingsGoal = typeof savingsGoals.$inferSelect;
export type InsertSavingsGoal = z.infer<typeof insertSavingsGoalSchema>;
export type Budget = typeof budgets.$inferSelect;
export type InsertBudget = z.infer<typeof insertBudgetSchema>;
export type AiChatSession = typeof aiChatSessions.$inferSelect;
export type InsertAiChatSession = z.infer<typeof insertAiChatSessionSchema>;
export type FamilyGroup = typeof familyGroups.$inferSelect;
export type InsertFamilyGroup = z.infer<typeof insertFamilyGroupSchema>;
export type FamilyGroupMember = typeof familyGroupMembers.$inferSelect;
export type InsertFamilyGroupMember = z.infer<typeof insertFamilyGroupMemberSchema>;

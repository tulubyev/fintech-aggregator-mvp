import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { authService } from "./services/authService";
import { twoFactorService } from "./services/twoFactorService";
import { bankService } from "./services/bankService";
import { aiService } from "./services/aiService";
import { testingService } from "./services/testingService";
import { esiaService } from "./services/esiaService";
import { z } from "zod";
import rateLimit from "express-rate-limit";

// Extend Request type to include user
interface AuthenticatedRequest extends Request {
  user?: any;
}

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // limit each user to 100 requests per windowMs
  message: "Слишком много запросов, попробуйте позже",
  standardHeaders: true,
  legacyHeaders: false,
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: "Слишком много попыток входа, попробуйте позже",
});

// Authentication middleware
const authenticateToken = async (req: AuthenticatedRequest, res: Response, next: any) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Токен доступа отсутствует' });
  }

  try {
    const user = await authService.verifyAccessToken(token);
    req.user = user;
    next();
  } catch (error) {
    return res.status(403).json({ message: 'Недействительный токен' });
  }
};

// Validation schemas
const registerSchema = z.object({
  email: z.string().email('Неверный формат email').optional().or(z.literal('')),
  password: z.string().min(6, 'Пароль должен содержать минимум 6 символов'),
  firstName: z.string().min(1, 'Имя обязательно'),
  lastName: z.string().min(1, 'Фамилия обязательна'),
  phone: z.string().min(10, 'Номер телефона обязателен (минимум 10 цифр)').regex(/^\+?[1-9]\d{9,14}$/, 'Неверный формат номера телефона'),
});

const loginSchema = z.object({
  identifier: z.string().min(1, 'Введите email или телефон'),
  password: z.string().min(1, 'Пароль обязателен'),
  twoFactorCode: z.string().optional(),
});

const twoFactorVerifySchema = z.object({
  code: z.string().min(6, 'Код должен содержать минимум 6 символов'),
});

const enableTwoFactorSchema = z.object({
  secret: z.string().min(1, 'Секретный ключ обязателен'),
  verificationCode: z.string().length(6, 'Код должен содержать 6 цифр'),
  backupCodes: z.array(z.string()),
});

const savingsGoalSchema = z.object({
  name: z.string().min(1, 'Название цели обязательно'),
  description: z.string().optional(),
  targetAmount: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Неверный формат суммы'),
  targetDate: z.string().optional(),
});

const budgetSchema = z.object({
  category: z.string().min(1, 'Категория обязательна'),
  monthlyLimit: z.string().regex(/^\d+(\.\d{1,2})?$/, 'Неверный формат лимита'),
  month: z.number().min(1).max(12),
  year: z.number(),
});

export async function registerRoutes(app: Express): Promise<Server> {
  // Apply rate limiting to all API routes
  app.use('/api', apiLimiter);

  // Authentication routes
  app.post('/api/auth/register', authLimiter, async (req, res) => {
    try {
      const validatedData = registerSchema.parse(req.body);
      console.log('Validated registration data:', validatedData);
      const result = await authService.register(validatedData);
      
      res.cookie('refreshToken', result.tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      });

      res.json({
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
        },
        accessToken: result.tokens.accessToken,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка регистрации' });
    }
  });

  app.post('/api/auth/login', authLimiter, async (req, res) => {
    try {
      const { identifier, password, twoFactorCode } = loginSchema.parse(req.body);
      
      // Первый этап - проверяем логин и пароль
      const loginResult = await authService.login(identifier, password);
      
      // Проверяем нужна ли 2FA
      const requiresTwoFactor = await twoFactorService.requiresTwoFactor(loginResult.user.id);
      
      if (requiresTwoFactor && !twoFactorCode) {
        // Возвращаем частичный ответ - нужен 2FA код
        return res.status(206).json({ 
          message: 'Требуется код двухфакторной аутентификации',
          requiresTwoFactor: true,
          userId: loginResult.user.id
        });
      }
      
      if (requiresTwoFactor && twoFactorCode) {
        // Проверяем 2FA код
        const isValidTwoFactor = await twoFactorService.verifyTwoFactor(loginResult.user.id, twoFactorCode);
        if (!isValidTwoFactor) {
          return res.status(400).json({ message: 'Неверный код двухфакторной аутентификации' });
        }
      }
      
      const result = loginResult;
      
      res.cookie('refreshToken', result.tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
        },
        accessToken: result.tokens.accessToken,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      res.status(401).json({ message: error instanceof Error ? error.message : 'Ошибка входа' });
    }
  });

  app.post('/api/auth/refresh', async (req, res) => {
    try {
      const refreshToken = req.cookies.refreshToken;
      if (!refreshToken) {
        return res.status(401).json({ message: 'Refresh token отсутствует' });
      }

      const tokens = await authService.refreshToken(refreshToken);
      
      res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({ accessToken: tokens.accessToken });
    } catch (error) {
      res.status(401).json({ message: 'Недействительный refresh token' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('refreshToken');
    res.json({ message: 'Успешный выход' });
  });

  // Mock Gosuslugi OAuth
  app.post('/api/auth/gosuslugi', async (req, res) => {
    try {
      const { code } = req.body;
      if (!code) {
        return res.status(400).json({ message: 'Код авторизации отсутствует' });
      }

      const result = await authService.mockGosuslugiAuth(code);
      
      res.cookie('refreshToken', result.tokens.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      res.json({
        user: {
          id: result.user.id,
          email: result.user.email,
          firstName: result.user.firstName,
          lastName: result.user.lastName,
        },
        accessToken: result.tokens.accessToken,
      });
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка OAuth' });
    }
  });

  // Dashboard data routes
  app.get('/api/dashboard/stats', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const currentDate = new Date();
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();

      const [totalBalance, monthlyIncome, monthlyExpenses, savingsGoals] = await Promise.all([
        storage.getTotalBalance(userId),
        storage.getMonthlyIncome(userId, month, year),
        storage.getMonthlyExpenses(userId, month, year),
        storage.getSavingsGoals(userId),
      ]);

      const totalSavings = savingsGoals.reduce((sum, goal) => sum + parseFloat(goal.currentAmount || "0"), 0);

      res.json({
        totalBalance: parseFloat(totalBalance),
        monthlyIncome: parseFloat(monthlyIncome),
        monthlyExpenses: parseFloat(monthlyExpenses),
        totalSavings,
        savingsGoalsCount: savingsGoals.length,
      });
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения статистики' });
    }
  });

  app.get('/api/dashboard/spending-categories', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user!.id;
      const currentDate = new Date();
      const month = currentDate.getMonth() + 1;
      const year = currentDate.getFullYear();

      const categories = await storage.getMonthlySpendingByCategory(userId, month, year);
      res.json(categories);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения категорий трат' });
    }
  });

  // Bank connection routes
  app.get('/api/banks/connections', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const connections = await storage.getBankConnections(req.user!.id);
      
      // Don't return sensitive token data
      const safeConnections = connections.map(conn => ({
        id: conn.id,
        bankCode: conn.bankCode,
        bankName: conn.bankName,
        status: conn.status,
        lastSyncAt: conn.lastSyncAt,
        createdAt: conn.createdAt,
      }));

      res.json(safeConnections);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения подключений банков' });
    }
  });

  app.post('/api/banks/connect', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { bankCode } = req.body;
      if (!bankCode) {
        return res.status(400).json({ message: 'Код банка обязателен' });
      }

      const result = await bankService.initiateOAuth(req.user!.id, bankCode);
      res.json(result);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка подключения банка' });
    }
  });

  app.post('/api/banks/oauth-callback', authenticateToken, async (req, res) => {
    try {
      const { consentId, authCode } = req.body;
      if (!consentId || !authCode) {
        return res.status(400).json({ message: 'Отсутствуют необходимые параметры' });
      }

      const connection = await bankService.handleOAuthCallback(consentId, authCode);
      res.json({ success: true, connectionId: connection.id });
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка OAuth callback' });
    }
  });

  app.delete('/api/banks/connections/:connectionId', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { connectionId } = req.params;
      await bankService.disconnectBank(req.user!.id, connectionId);
      res.json({ success: true });
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка отключения банка' });
    }
  });

  // Account routes
  app.get('/api/accounts', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const accounts = await storage.getAccounts(req.user!.id);
      res.json(accounts);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения счетов' });
    }
  });

  // Transaction routes
  app.get('/api/transactions', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const transactions = await storage.getTransactions(req.user!.id, limit);
      res.json(transactions);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения транзакций' });
    }
  });

  // Savings goals routes
  app.get('/api/savings-goals', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const goals = await storage.getSavingsGoals(req.user!.id);
      res.json(goals);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения целей накоплений' });
    }
  });

  app.post('/api/savings-goals', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const validatedData = savingsGoalSchema.parse(req.body);
      const goal = await storage.createSavingsGoal({
        ...validatedData,
        userId: req.user!.id,
        targetDate: validatedData.targetDate ? new Date(validatedData.targetDate) : undefined,
      });
      res.json(goal);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка создания цели' });
    }
  });

  app.patch('/api/savings-goals/:goalId', authenticateToken, async (req, res) => {
    try {
      const { goalId } = req.params;
      const updates = req.body;
      
      const goal = await storage.updateSavingsGoal(goalId, updates);
      if (!goal) {
        return res.status(404).json({ message: 'Цель не найдена' });
      }
      
      res.json(goal);
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка обновления цели' });
    }
  });

  // Budget routes
  app.get('/api/budgets', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const currentDate = new Date();
      const month = parseInt(req.query.month as string) || currentDate.getMonth() + 1;
      const year = parseInt(req.query.year as string) || currentDate.getFullYear();
      
      const budgets = await storage.getBudgets(req.user!.id, month, year);
      res.json(budgets);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения бюджетов' });
    }
  });

  app.post('/api/budgets', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const validatedData = budgetSchema.parse(req.body);
      const budget = await storage.createBudget({
        ...validatedData,
        userId: req.user!.id,
      });
      res.json(budget);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: error.errors[0].message });
      }
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка создания бюджета' });
    }
  });

  // Two-Factor Authentication Routes
  app.post('/api/auth/2fa/setup', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const setupData = await twoFactorService.generateTOTPSetup(userId);
      res.json(setupData);
    } catch (error) {
      console.error('2FA setup error:', error);
      res.status(500).json({ message: error instanceof Error ? error.message : 'Ошибка настройки 2FA' });
    }
  });

  app.post('/api/auth/2fa/enable', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { secret, verificationCode, backupCodes } = enableTwoFactorSchema.parse(req.body);
      const userId = req.user.id;
      
      await twoFactorService.enableTwoFactor(userId, secret, verificationCode, backupCodes);
      res.json({ message: 'Двухфакторная аутентификация включена' });
    } catch (error) {
      console.error('2FA enable error:', error);
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка включения 2FA' });
    }
  });

  app.post('/api/auth/2fa/disable', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { code } = twoFactorVerifySchema.parse(req.body);
      const userId = req.user.id;
      
      await twoFactorService.disableTwoFactor(userId, code);
      res.json({ message: 'Двухфакторная аутентификация отключена' });
    } catch (error) {
      console.error('2FA disable error:', error);
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка отключения 2FA' });
    }
  });

  app.get('/api/auth/2fa/status', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const userId = req.user.id;
      const requiresTwoFactor = await twoFactorService.requiresTwoFactor(userId);
      res.json({ enabled: requiresTwoFactor });
    } catch (error) {
      console.error('2FA status error:', error);
      res.status(500).json({ message: 'Ошибка получения статуса 2FA' });
    }
  });

  app.post('/api/auth/sms/send', authLimiter, async (req, res) => {
    try {
      const { phone } = z.object({ phone: z.string() }).parse(req.body);
      const result = await twoFactorService.sendSMSCode(phone);
      res.json(result);
    } catch (error) {
      console.error('SMS send error:', error);
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка отправки SMS' });
    }
  });

  app.post('/api/auth/sms/verify', authLimiter, async (req, res) => {
    try {
      const { phone, code } = z.object({ 
        phone: z.string(),
        code: z.string().length(6) 
      }).parse(req.body);
      
      const isValid = await twoFactorService.verifySMSCode(phone, code);
      if (isValid) {
        res.json({ message: 'SMS код подтвержден' });
      } else {
        res.status(400).json({ message: 'Неверный или истекший SMS код' });
      }
    } catch (error) {
      console.error('SMS verify error:', error);
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка проверки SMS' });
    }
  });

  // AI Assistant routes
  app.post('/api/ai/chat/session', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const session = await aiService.createChatSession(req.user!.id);
      res.json(session);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка создания сессии чата' });
    }
  });

  app.post('/api/ai/chat/message', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const { sessionId, message } = req.body;
      if (!sessionId || !message) {
        return res.status(400).json({ message: 'SessionId и сообщение обязательны' });
      }

      const reply = await aiService.sendMessage(req.user!.id, sessionId, message);
      res.json({ reply });
    } catch (error) {
      res.status(400).json({ message: error instanceof Error ? error.message : 'Ошибка обработки сообщения' });
    }
  });

  app.get('/api/ai/insights', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const insights = await aiService.getFinancialInsights(req.user!.id);
      res.json({ insights });
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения финансовых рекомендаций' });
    }
  });

  app.get('/api/ai/chat/sessions', authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const sessions = await storage.getAiChatSessions(req.user!.id);
      res.json(sessions);
    } catch (error) {
      res.status(500).json({ message: 'Ошибка получения сессий чата' });
    }
  });

  // Testing routes (только в development)
  if (process.env.NODE_ENV === 'development') {
    app.post('/api/test/create-users', async (req, res) => {
      try {
        const users = await testingService.createTestUsers();
        res.json({
          message: `Создано ${users.length} тестовых пользователей`,
          users: users.map(u => ({
            role: u.role,
            planType: u.planType,
            phone: u.credentials.phone,
            name: `${u.user.firstName} ${u.user.lastName}`,
          })),
        });
      } catch (error) {
        res.status(500).json({ 
          message: error instanceof Error ? error.message : 'Ошибка создания тестовых пользователей' 
        });
      }
    });

    app.post('/api/test/run-suite', async (req, res) => {
      try {
        const results = await testingService.runFullTestSuite();
        res.json(results);
      } catch (error) {
        res.status(500).json({ 
          message: error instanceof Error ? error.message : 'Ошибка запуска тестов' 
        });
      }
    });

    app.post('/api/test/cleanup', async (req, res) => {
      try {
        await testingService.cleanupTestData();
        res.json({ message: 'Тестовые данные очищены' });
      } catch (error) {
        res.status(500).json({ 
          message: error instanceof Error ? error.message : 'Ошибка очистки тестовых данных' 
        });
      }
    });

    app.get('/api/test/roles/:role', async (req, res) => {
      try {
        const { role } = req.params;
        const result = await testingService.runRoleTest(role);
        res.json(result);
      } catch (error) {
        res.status(500).json({ 
          message: error instanceof Error ? error.message : `Ошибка тестирования роли ${req.params.role}` 
        });
      }
    });
  }

  const httpServer = createServer(app);
  return httpServer;
}

import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { 
  Play, 
  Users, 
  Trash2, 
  CheckCircle, 
  XCircle, 
  Clock,
  UserCheck,
  Shield,
  Building
} from 'lucide-react';

interface TestResult {
  name: string;
  status: "passed" | "failed" | "skipped";
  message?: string;
  data?: any;
}

interface RoleTestResult {
  role: string;
  tests: TestResult[];
}

interface TestSummary {
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
}

interface TestSuiteResult {
  summary: TestSummary;
  results: RoleTestResult[];
}

interface TestUser {
  role: string;
  planType: string;
  phone: string;
  name: string;
}

export default function TestingPage() {
  const [testResults, setTestResults] = useState<TestSuiteResult | null>(null);
  const [testUsers, setTestUsers] = useState<TestUser[]>([]);

  const createUsersMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/test/create-users');
      return res.json();
    },
    onSuccess: (data) => {
      setTestUsers(data.users);
    },
  });

  const runTestSuiteMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/test/run-suite');
      return res.json();
    },
    onSuccess: (data: TestSuiteResult) => {
      setTestResults(data);
    },
  });

  const cleanupMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/test/cleanup');
      return res.json();
    },
    onSuccess: () => {
      setTestUsers([]);
      setTestResults(null);
    },
  });

  const roleTestMutation = useMutation({
    mutationFn: async (role: string) => {
      const res = await apiRequest('GET', `/api/test/roles/${role}`);
      return res.json();
    },
  });

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'personal':
        return <UserCheck className="h-4 w-4" />;
      case 'family_admin':
        return <Users className="h-4 w-4" />;
      case 'family_member':
        return <Shield className="h-4 w-4" />;
      case 'business':
        return <Building className="h-4 w-4" />;
      default:
        return <UserCheck className="h-4 w-4" />;
    }
  };

  const getRoleLabel = (role: string) => {
    const labels = {
      'personal': 'Личный аккаунт',
      'family_admin': 'Админ семьи',
      'family_member': 'Участник семьи',
      'business': 'Бизнес аккаунт'
    };
    return labels[role as keyof typeof labels] || role;
  };

  const getTestIcon = (status: string) => {
    switch (status) {
      case 'passed':
        return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-600" />;
      case 'skipped':
        return <Clock className="h-4 w-4 text-yellow-600" />;
      default:
        return <Clock className="h-4 w-4 text-gray-600" />;
    }
  };

  return (
    <div className="container max-w-6xl mx-auto p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Тестирование ролей пользователей</h1>
          <p className="text-muted-foreground">
            Создание тестовых пользователей и проверка функций для разных ролей
          </p>
        </div>

        {/* Управление тестированием */}
        <Card>
          <CardHeader>
            <CardTitle>Управление тестами</CardTitle>
            <CardDescription>
              Создайте тестовых пользователей и запустите проверку функций
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-3">
              <Button 
                onClick={() => createUsersMutation.mutate()}
                disabled={createUsersMutation.isPending}
                variant="default"
              >
                <Users className="mr-2 h-4 w-4" />
                {createUsersMutation.isPending ? 'Создание...' : 'Создать тестовых пользователей'}
              </Button>
              
              <Button 
                onClick={() => runTestSuiteMutation.mutate()}
                disabled={runTestSuiteMutation.isPending || testUsers.length === 0}
                variant="secondary"
              >
                <Play className="mr-2 h-4 w-4" />
                {runTestSuiteMutation.isPending ? 'Выполнение...' : 'Запустить все тесты'}
              </Button>
              
              <Button 
                onClick={() => cleanupMutation.mutate()}
                disabled={cleanupMutation.isPending}
                variant="destructive"
              >
                <Trash2 className="mr-2 h-4 w-4" />
                {cleanupMutation.isPending ? 'Очистка...' : 'Очистить тестовые данные'}
              </Button>
            </div>

            {(createUsersMutation.error || runTestSuiteMutation.error || cleanupMutation.error) && (
              <Alert variant="destructive">
                <AlertDescription>
                  Ошибка: {
                    (createUsersMutation.error as any)?.message || 
                    (runTestSuiteMutation.error as any)?.message ||
                    (cleanupMutation.error as any)?.message
                  }
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Тестовые пользователи */}
        {testUsers.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Созданные тестовые пользователи</CardTitle>
              <CardDescription>
                {testUsers.length} пользователей готовы для тестирования
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {testUsers.map((user, index) => (
                  <div key={index} className="border rounded-lg p-4 space-y-2">
                    <div className="flex items-center gap-2">
                      {getRoleIcon(user.role)}
                      <span className="font-medium">{user.name}</span>
                    </div>
                    <div className="space-y-1 text-sm text-muted-foreground">
                      <div>Роль: <Badge variant="outline">{getRoleLabel(user.role)}</Badge></div>
                      <div>План: <Badge variant="secondary">{user.planType}</Badge></div>
                      <div>Телефон: {user.phone}</div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => roleTestMutation.mutate(user.role)}
                      disabled={roleTestMutation.isPending}
                      className="w-full"
                    >
                      Тест роли
                    </Button>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Результаты тестирования */}
        {testResults && (
          <Card>
            <CardHeader>
              <CardTitle>Результаты тестирования</CardTitle>
              <CardDescription>
                Статистика и детальные результаты по всем ролям
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Общая статистика */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 bg-muted rounded-lg">
                  <div className="text-2xl font-bold">{testResults.summary.totalTests}</div>
                  <div className="text-sm text-muted-foreground">Всего тестов</div>
                </div>
                <div className="text-center p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-green-600">{testResults.summary.passedTests}</div>
                  <div className="text-sm text-green-700 dark:text-green-300">Пройдено</div>
                </div>
                <div className="text-center p-4 bg-red-50 dark:bg-red-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-red-600">{testResults.summary.failedTests}</div>
                  <div className="text-sm text-red-700 dark:text-red-300">Провалено</div>
                </div>
                <div className="text-center p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
                  <div className="text-2xl font-bold text-yellow-600">{testResults.summary.skippedTests}</div>
                  <div className="text-sm text-yellow-700 dark:text-yellow-300">Пропущено</div>
                </div>
              </div>

              {/* Прогресс */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Успешность тестирования</span>
                  <span>{Math.round((testResults.summary.passedTests / testResults.summary.totalTests) * 100)}%</span>
                </div>
                <Progress 
                  value={(testResults.summary.passedTests / testResults.summary.totalTests) * 100}
                  className="h-2"
                />
              </div>

              <Separator />

              {/* Результаты по ролям */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Детальные результаты по ролям</h3>
                {testResults.results.map((roleResult, index) => (
                  <Card key={index}>
                    <CardHeader className="pb-3">
                      <CardTitle className="flex items-center gap-2 text-base">
                        {getRoleIcon(roleResult.role)}
                        {getRoleLabel(roleResult.role)}
                        <Badge variant={
                          roleResult.tests.every(t => t.status === 'passed') ? 'default' : 
                          roleResult.tests.some(t => t.status === 'failed') ? 'destructive' : 'secondary'
                        }>
                          {roleResult.tests.filter(t => t.status === 'passed').length}/{roleResult.tests.length}
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {roleResult.tests.map((test, testIndex) => (
                          <div key={testIndex} className="flex items-start justify-between p-3 border rounded-lg">
                            <div className="flex items-center gap-2">
                              {getTestIcon(test.status)}
                              <div>
                                <div className="font-medium">{test.name}</div>
                                {test.message && (
                                  <div className="text-sm text-muted-foreground">{test.message}</div>
                                )}
                                {test.data && (
                                  <div className="text-xs text-muted-foreground mt-1">
                                    {JSON.stringify(test.data)}
                                  </div>
                                )}
                              </div>
                            </div>
                            <Badge variant={
                              test.status === 'passed' ? 'default' :
                              test.status === 'failed' ? 'destructive' : 'secondary'
                            }>
                              {test.status === 'passed' ? 'Пройден' :
                               test.status === 'failed' ? 'Провален' : 'Пропущен'}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Описание тестируемых функций */}
        <Card>
          <CardHeader>
            <CardTitle>Тестируемые функции по ролям</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <UserCheck className="h-4 w-4" />
                  Личный аккаунт (Personal)
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Аутентификация пользователя</li>
                  <li>• Доступ к личным счетам</li>
                  <li>• Просмотр транзакций</li>
                  <li>• Управление бюджетами</li>
                  <li>• Создание финансовых целей</li>
                  <li>• AI-ассистент</li>
                </ul>
              </div>
              
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  Администратор семьи (Family Admin)
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Все функции личного аккаунта</li>
                  <li>• Создание семейных групп</li>
                  <li>• Управление участниками семьи</li>
                  <li>• Настройка разрешений</li>
                  <li>• Совместные бюджеты</li>
                  <li>• Семейные цели накоплений</li>
                </ul>
              </div>
              
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <Shield className="h-4 w-4" />
                  Участник семьи (Family Member)
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Ограниченный доступ к функциям</li>
                  <li>• Просмотр семейного бюджета</li>
                  <li>• Управление назначенными категориями</li>
                  <li>• Участие в семейных целях</li>
                  <li>• Соблюдение лимитов трат</li>
                </ul>
              </div>
              
              <div className="space-y-3">
                <h4 className="font-medium flex items-center gap-2">
                  <Building className="h-4 w-4" />
                  Бизнес аккаунт (Business)
                </h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>• Корпоративные финансы</li>
                  <li>• Командная работа</li>
                  <li>• Расширенная аналитика</li>
                  <li>• Интеграция с бухгалтерией</li>
                  <li>• API доступ</li>
                  <li>• Настраиваемые отчеты</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
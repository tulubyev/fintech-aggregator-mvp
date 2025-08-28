import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "../hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";
import { EsiaAuth } from "@/components/EsiaAuth";

export default function Login() {
  const [, setLocation] = useLocation();
  const { login, register, gosuslugiAuth, isLoading } = useAuth();
  const { toast } = useToast();
  
  const [loginForm, setLoginForm] = useState({
    identifier: "",
    password: "",
    twoFactorCode: "",
  });

  const [showTwoFactor, setShowTwoFactor] = useState(false);
  const [tempUserId, setTempUserId] = useState<string | null>(null);
  
  const [registerForm, setRegisterForm] = useState({
    email: "",
    password: "",
    firstName: "",
    lastName: "",
    phone: "",
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Попытка входа с основными данными и 2FA кодом (если есть)
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          identifier: loginForm.identifier,
          password: loginForm.password,
          twoFactorCode: loginForm.twoFactorCode || undefined,
        }),
      });

      const data = await response.json();

      if (response.status === 206 && data.requiresTwoFactor) {
        // Нужен 2FA код
        setShowTwoFactor(true);
        setTempUserId(data.userId);
        toast({
          title: "Требуется 2FA",
          description: "Введите код из приложения аутентификатора",
        });
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || 'Ошибка входа');
      }

      // Успешный вход
      localStorage.setItem('accessToken', data.accessToken);
      toast({
        title: "Успешный вход",
        description: "Добро пожаловать в FinTrack!",
      });
      setLocation("/");
    } catch (error) {
      toast({
        title: "Ошибка входа",
        description: error instanceof Error ? error.message : "Неверные данные",
        variant: "destructive",
      });
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await register(registerForm);
      toast({
        title: "Регистрация успешна",
        description: "Добро пожаловать в FinTrack!",
      });
      setLocation("/");
    } catch (error) {
      toast({
        title: "Ошибка регистрации",
        description: error instanceof Error ? error.message : "Произошла ошибка",
        variant: "destructive",
      });
    }
  };

  const handleGosuslugiAuth = async () => {
    try {
      // For MVP, generate a mock OAuth code
      const mockCode = `mock_auth_${Date.now()}`;
      await gosuslugiAuth(mockCode);
      toast({
        title: "Успешная авторизация",
        description: "Вход через Госуслуги выполнен успешно!",
      });
      setLocation("/");
    } catch (error) {
      toast({
        title: "Ошибка авторизации",
        description: error instanceof Error ? error.message : "Произошла ошибка",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="flex items-center justify-center space-x-2 mb-4">
            <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
              <span className="text-primary-foreground font-bold text-xl">₽</span>
            </div>
            <CardTitle className="text-2xl font-bold text-primary">FinTrack</CardTitle>
          </div>
          <CardDescription>
            Умное управление финансами
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="space-y-4">
            <EsiaAuth 
              onSuccess={(user) => {
                toast({
                  title: "Авторизация успешна",
                  description: `Добро пожаловать, ${user.firstName}!`,
                });
                setLocation("/");
              }}
              onError={(error) => {
                toast({
                  title: "Ошибка авторизации",
                  description: error,
                  variant: "destructive",
                });
              }}
            />

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">
                  или
                </span>
              </div>
            </div>

            <Tabs defaultValue="login" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login" data-testid="tab-login">Вход</TabsTrigger>
                <TabsTrigger value="register" data-testid="tab-register">Регистрация</TabsTrigger>
              </TabsList>
              
              <TabsContent value="login">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="login-identifier">Email или телефон</Label>
                    <Input
                      id="login-identifier"
                      type="text"
                      placeholder="example@mail.ru или +7 900 123-45-67"
                      value={loginForm.identifier}
                      onChange={(e) => setLoginForm({ ...loginForm, identifier: e.target.value })}
                      required
                      data-testid="input-login-identifier"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="login-password">Пароль</Label>
                    <Input
                      id="login-password"
                      type="password"
                      value={loginForm.password}
                      onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                      required
                      data-testid="input-login-password"
                    />
                  </div>
                  
                  {showTwoFactor && (
                    <div className="space-y-2">
                      <Label htmlFor="login-2fa">Код 2FA</Label>
                      <Input
                        id="login-2fa"
                        type="text"
                        placeholder="000000"
                        maxLength={6}
                        value={loginForm.twoFactorCode}
                        onChange={(e) => setLoginForm({ ...loginForm, twoFactorCode: e.target.value.replace(/\D/g, '') })}
                        className="text-center text-lg tracking-widest font-mono"
                        data-testid="input-login-2fa"
                      />
                      <p className="text-sm text-muted-foreground text-center">
                        Введите код из приложения аутентификатора
                      </p>
                    </div>
                  )}
                  <Button 
                    type="submit" 
                    className="w-full"
                    disabled={isLoading}
                    data-testid="button-login-submit"
                  >
                    {isLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Войти
                  </Button>
                </form>
              </TabsContent>
              
              <TabsContent value="register">
                <form onSubmit={handleRegister} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="register-firstName">Имя</Label>
                      <Input
                        id="register-firstName"
                        type="text"
                        value={registerForm.firstName}
                        onChange={(e) => setRegisterForm({ ...registerForm, firstName: e.target.value })}
                        required
                        data-testid="input-register-firstname"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-lastName">Фамилия</Label>
                      <Input
                        id="register-lastName"
                        type="text"
                        value={registerForm.lastName}
                        onChange={(e) => setRegisterForm({ ...registerForm, lastName: e.target.value })}
                        required
                        data-testid="input-register-lastname"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-email">Email (необязательно)</Label>
                    <Input
                      id="register-email"
                      type="email"
                      placeholder="example@mail.ru"
                      value={registerForm.email}
                      onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                      data-testid="input-register-email"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-phone">Телефон *</Label>
                    <Input
                      id="register-phone"
                      type="tel"
                      placeholder="+7 (900) 123-45-67"
                      value={registerForm.phone}
                      onChange={(e) => setRegisterForm({ ...registerForm, phone: e.target.value })}
                      required
                      pattern="^\+?[1-9]\d{9,14}$"
                      title="Введите корректный номер телефона (минимум 10 цифр)"
                      data-testid="input-register-phone"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="register-password">Пароль</Label>
                    <Input
                      id="register-password"
                      type="password"
                      value={registerForm.password}
                      onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })}
                      required
                      data-testid="input-register-password"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full"
                    disabled={isLoading}
                    data-testid="button-register-submit"
                  >
                    {isLoading ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : null}
                    Зарегистрироваться
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

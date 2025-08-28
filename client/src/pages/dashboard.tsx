import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "../hooks/useAuth";
import Header from "../components/layout/Header";
import Sidebar from "../components/layout/Sidebar";
import StatsCards from "../components/dashboard/StatsCards";
import SpendingChart from "../components/dashboard/SpendingChart";
import RecentTransactions from "../components/dashboard/RecentTransactions";
import SavingsGoals from "../components/dashboard/SavingsGoals";
import ConnectedBanks from "../components/dashboard/ConnectedBanks";
import AIAssistant from "../components/dashboard/AIAssistant";

export default function Dashboard() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      setLocation("/login");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 bg-primary rounded-full flex items-center justify-center mx-auto mb-4">
            <span className="text-2xl">₽</span>
          </div>
          <p className="text-muted-foreground">Загрузка...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect to login
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <div className="flex-1 flex">
        <Sidebar />
        
        <main className="flex-1 overflow-auto">
          <div className="max-w-7xl mx-auto p-6 space-y-8">
            {/* Welcome Section */}
            <section>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
                <div>
                  <h2 className="text-2xl font-bold text-foreground">
                    Добро пожаловать, {user?.firstName}!
                  </h2>
                  <p className="text-muted-foreground mt-1">
                    Вот обзор ваших финансов на сегодня
                  </p>
                </div>
              </div>
            </section>

            {/* Stats Cards */}
            <StatsCards />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left Column - Analytics */}
              <div className="lg:col-span-2 space-y-6">
                <SpendingChart />
                <RecentTransactions />
              </div>

              {/* Right Column - Goals, Banks, AI */}
              <div className="space-y-6">
                <SavingsGoals />
                <ConnectedBanks />
                <AIAssistant />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

import React from 'react';
import { TwoFactorSetup } from '@/components/security/TwoFactorSetup';

export default function SecurityPage() {
  return (
    <div className="container max-w-4xl mx-auto p-6">
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Безопасность</h1>
          <p className="text-muted-foreground">
            Управление настройками безопасности и двухфакторной аутентификации
          </p>
        </div>
        
        <TwoFactorSetup />
      </div>
    </div>
  );
}
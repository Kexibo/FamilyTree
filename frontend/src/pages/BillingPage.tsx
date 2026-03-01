import { useMutation, useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';

import { api } from '../shared/api/endpoints';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';

export const BillingPage = () => {
  const subscriptionQuery = useQuery({ queryKey: ['subscription'], queryFn: api.getSubscription });

  const activateMutation = useMutation({
    mutationFn: api.subscribePlaceholder,
    onSuccess: () => {
      void subscriptionQuery.refetch();
    }
  });

  const subscription = subscriptionQuery.data;

  return (
    <main className="min-h-screen bg-slate-50 p-6 font-body">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-3xl font-bold text-slate-900">Billing</h1>
          <Link className="text-sm font-semibold text-sky-700 hover:text-sky-600" to="/">
            Вернуться к дереву
          </Link>
        </div>

        <Card className="p-6">
          <p className="text-sm text-slate-600">Текущий план</p>
          <p className="mt-2 text-2xl font-semibold text-slate-900">{subscription?.plan ?? 'Загрузка...'}</p>
          <p className="mt-1 text-sm text-slate-500">Статус: {subscription?.status ?? '—'}</p>
          <p className="mt-1 text-sm text-slate-500">Истекает: {subscription?.expires_at ?? '—'}</p>

          <Button className="mt-6" onClick={() => activateMutation.mutate()} disabled={activateMutation.isPending}>
            {activateMutation.isPending ? 'Активация...' : 'Активировать Pro (заглушка)'}
          </Button>
        </Card>
      </div>
    </main>
  );
};

import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { api } from '../shared/api/endpoints';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Input } from '../shared/ui/Input';
import { authStorage } from '../shared/utils/authStorage';

export const LoginPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('demo@example.com');
  const [password, setPassword] = useState('demo12345');
  const [error, setError] = useState<string | null>(null);

  const loginMutation = useMutation({
    mutationFn: api.login,
    onSuccess: (response) => {
      authStorage.setTokens(response.tokens);
      authStorage.setUser(response.user);
      navigate('/');
    },
    onError: () => setError('Не удалось войти. Проверьте email и пароль.')
  });

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-amber-50 via-cyan-50 to-slate-100 p-6 font-body">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,rgba(14,165,233,0.12),transparent_35%),radial-gradient(circle_at_80%_0%,rgba(245,158,11,0.16),transparent_30%)]" />
      <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <Card className="relative z-10 w-full max-w-md p-8 shadow-glow">
          <h1 className="font-display text-3xl font-bold text-slate-900">FamilyTree Board</h1>
          <p className="mt-2 text-sm text-slate-500">Войдите, чтобы редактировать ваши деревья</p>

          <form
            className="mt-6 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setError(null);
              loginMutation.mutate({ email, password });
            }}
          >
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Email</span>
              <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Пароль</span>
              <Input
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>

            {error ? <p className="text-sm text-rose-600">{error}</p> : null}

            <Button type="submit" className="w-full" disabled={loginMutation.isPending}>
              {loginMutation.isPending ? 'Вход...' : 'Войти'}
            </Button>
          </form>

          <p className="mt-4 text-sm text-slate-500">
            Нет аккаунта?{' '}
            <Link className="font-semibold text-sky-700 hover:text-sky-600" to="/register">
              Регистрация
            </Link>
          </p>
        </Card>
      </motion.div>
    </main>
  );
};

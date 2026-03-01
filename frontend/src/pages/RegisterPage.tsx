import { useMutation } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { api } from '../shared/api/endpoints';
import { Button } from '../shared/ui/Button';
import { Card } from '../shared/ui/Card';
import { Input } from '../shared/ui/Input';
import { authStorage } from '../shared/utils/authStorage';

export const RegisterPage = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const registerMutation = useMutation({
    mutationFn: api.register,
    onSuccess: (response) => {
      authStorage.setTokens(response.tokens);
      authStorage.setUser(response.user);
      navigate('/');
    },
    onError: () => setError('Регистрация не удалась. Возможно, email уже занят.')
  });

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-lime-50 via-slate-50 to-cyan-50 p-6 font-body">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_10%_10%,rgba(34,197,94,0.12),transparent_30%),radial-gradient(circle_at_90%_90%,rgba(14,165,233,0.12),transparent_35%)]" />
      <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }}>
        <Card className="relative z-10 w-full max-w-md p-8 shadow-glow">
          <h1 className="font-display text-3xl font-bold text-slate-900">Создать аккаунт</h1>
          <p className="mt-2 text-sm text-slate-500">Новый пользователь для работы с деревом</p>

          <form
            className="mt-6 space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              setError(null);
              registerMutation.mutate({ email, password });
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
                minLength={8}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>

            {error ? <p className="text-sm text-rose-600">{error}</p> : null}

            <Button type="submit" className="w-full" disabled={registerMutation.isPending}>
              {registerMutation.isPending ? 'Создание...' : 'Создать аккаунт'}
            </Button>
          </form>

          <p className="mt-4 text-sm text-slate-500">
            Уже есть аккаунт?{' '}
            <Link className="font-semibold text-sky-700 hover:text-sky-600" to="/login">
              Войти
            </Link>
          </p>
        </Card>
      </motion.div>
    </main>
  );
};

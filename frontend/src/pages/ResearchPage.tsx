import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { api } from '../shared/api/endpoints';
import { Button } from '../shared/ui/Button';
import { Input } from '../shared/ui/Input';

export const ResearchPage = () => {
  const [treeId, setTreeId] = useState('1');
  const [personId, setPersonId] = useState('1');

  const duplicatesQuery = useQuery({
    queryKey: ['research-duplicates', treeId],
    queryFn: () => api.getDuplicates(Number(treeId)),
    enabled: Number(treeId) > 0
  });
  const hypothesesQuery = useQuery({
    queryKey: ['research-hypotheses', treeId],
    queryFn: () => api.getHypotheses(Number(treeId)),
    enabled: Number(treeId) > 0
  });
  const candidatesQuery = useQuery({
    queryKey: ['research-candidates', personId],
    queryFn: () => api.getExternalCandidates(Number(personId)),
    enabled: Number(personId) > 0
  });

  const addSourceMutation = useMutation({
    mutationFn: () =>
      api.addSource(Number(personId), {
        source: 'manual',
        title: 'Ручной источник',
        url: 'https://example.org',
        confidence: 0.5
      })
  });

  return (
    <main className="min-h-screen bg-slate-100 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto max-w-5xl space-y-4">
        <h1 className="font-display text-3xl font-semibold">Research Hub</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Центр поиска по архивам/соцсетям, кандидатов совпадений, дублей и гипотез родства.
        </p>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="font-semibold">Дубли и гипотезы</h2>
            <div className="mt-2 flex gap-2">
              <Input value={treeId} onChange={(event) => setTreeId(event.target.value)} placeholder="Tree ID" />
            </div>
            <pre className="mt-3 max-h-60 overflow-auto rounded-lg bg-slate-100 p-2 text-xs dark:bg-slate-800">
              {JSON.stringify({ duplicates: duplicatesQuery.data, hypotheses: hypothesesQuery.data }, null, 2)}
            </pre>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
            <h2 className="font-semibold">Кандидаты из внешних источников</h2>
            <div className="mt-2 flex gap-2">
              <Input value={personId} onChange={(event) => setPersonId(event.target.value)} placeholder="Person ID" />
            </div>
            <pre className="mt-3 max-h-60 overflow-auto rounded-lg bg-slate-100 p-2 text-xs dark:bg-slate-800">
              {JSON.stringify(candidatesQuery.data, null, 2)}
            </pre>
            <Button className="mt-2 w-full" onClick={() => addSourceMutation.mutate()}>
              Подтвердить источник (demo)
            </Button>
          </section>
        </div>
      </div>
    </main>
  );
};

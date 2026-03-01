import { useEffect, useMemo, useState } from 'react';

import type { Person, Relationship } from '../../../entities/types';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import { fullName } from '../../../shared/utils/date';

interface ProfileTabProps {
  person: Person;
  persons: Person[];
  relationships: Relationship[];
  onSave: (payload: Partial<Person>) => Promise<void>;
  onDeletePerson: () => Promise<void>;
  onCreateRelationship: (payload: {
    type: 'parent_child' | 'spouse';
    from_person_id: number;
    to_person_id: number;
    meta?: Record<string, unknown> | null;
  }) => Promise<void>;
  onPatchRelationship: (relationshipId: number, payload: { meta?: Record<string, unknown> | null }) => Promise<void>;
  onDeleteRelationship: (relationshipId: number) => Promise<void>;
  onCreateSuggestedFather: () => Promise<void>;
}

type SpouseMeta = {
  union_type?: 'marriage' | 'civil';
  status?: 'active' | 'divorced';
  marriage_year?: number;
  marriage_date?: string;
  divorce_year?: number;
  divorce_date?: string;
};

export const ProfileTab = ({
  person,
  persons,
  relationships,
  onSave,
  onDeletePerson,
  onCreateRelationship,
  onPatchRelationship,
  onDeleteRelationship,
  onCreateSuggestedFather
}: ProfileTabProps) => {
  const [form, setForm] = useState({
    first_name: person.first_name,
    last_name: person.last_name,
    maiden_name: person.maiden_name ?? '',
    middle_name: person.middle_name ?? '',
    gender: person.gender,
    birth_date: person.birth_date ?? '',
    death_date: person.death_date ?? '',
    death_disposition: person.death_disposition ?? 'unknown',
    burial_place: person.burial_place ?? '',
    place: person.place ?? '',
    notes: person.notes ?? '',
    contact_phone: String(person.contacts?.phone ?? ''),
    contact_email: String(person.contacts?.email ?? '')
  });
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [relForm, setRelForm] = useState({
    partnerId: '',
    union_type: 'marriage' as 'marriage' | 'civil',
    status: 'active' as 'active' | 'divorced',
    marriage_year: String(new Date().getFullYear()),
    marriage_month: '',
    marriage_day: '',
    divorce_year: '',
    divorce_month: '',
    divorce_day: ''
  });

  useEffect(() => {
    setForm({
      first_name: person.first_name,
      last_name: person.last_name,
      maiden_name: person.maiden_name ?? '',
      middle_name: person.middle_name ?? '',
      gender: person.gender,
      birth_date: person.birth_date ?? '',
      death_date: person.death_date ?? '',
      death_disposition: person.death_disposition ?? 'unknown',
      burial_place: person.burial_place ?? '',
      place: person.place ?? '',
      notes: person.notes ?? '',
      contact_phone: String(person.contacts?.phone ?? ''),
      contact_email: String(person.contacts?.email ?? '')
    });
  }, [person]);

  const spouseRelationships = useMemo(
    () =>
      relationships.filter(
        (relationship) =>
          relationship.type === 'spouse' &&
          (relationship.from_person_id === person.id || relationship.to_person_id === person.id)
      ),
    [person.id, relationships]
  );

  const siblingRows = useMemo(() => {
    const parentMap = new Map<number, Set<number>>();
    relationships
      .filter((relationship) => relationship.type === 'parent_child')
      .forEach((relationship) => {
        if (!parentMap.has(relationship.to_person_id)) parentMap.set(relationship.to_person_id, new Set<number>());
        parentMap.get(relationship.to_person_id)?.add(relationship.from_person_id);
      });
    const selfParents = parentMap.get(person.id) ?? new Set<number>();
    if (!selfParents.size) return [];

    return persons
      .filter((candidate) => candidate.id !== person.id)
      .map((candidate) => {
        const candidateParents = parentMap.get(candidate.id) ?? new Set<number>();
        const sharedParents = [...selfParents].filter((parentId) => candidateParents.has(parentId));
        if (!sharedParents.length) return null;
        const labels = sharedParents.map((parentId) => {
          const parent = persons.find((entry) => entry.id === parentId);
          if (parent?.gender === 'female') return 'общая мать';
          if (parent?.gender === 'male') return 'общий отец';
          return 'общий родитель';
        });
        return {
          candidate,
          kind: sharedParents.length >= 2 ? 'Брат/сестра' : 'Сводный брат/сестра',
          labels: labels.join(', ')
        };
      })
      .filter(Boolean) as Array<{ candidate: Person; kind: string; labels: string }>;
  }, [person.id, persons, relationships]);

  const partnerOptions = useMemo(
    () => persons.filter((candidate) => candidate.id !== person.id),
    [person.id, persons]
  );

  const canSuggestFather = useMemo(() => {
    if (!person.middle_name && !person.last_name) return false;
    return !relationships.some(
      (relationship) =>
        relationship.type === 'parent_child' &&
        relationship.to_person_id === person.id &&
        (persons.find((entry) => entry.id === relationship.from_person_id)?.gender === 'male')
    );
  }, [person.id, person.last_name, person.middle_name, persons, relationships]);

  return (
    <form
      className="space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        setSaving(true);
        await onSave({
          first_name: form.first_name,
          last_name: form.last_name,
          maiden_name: form.maiden_name || null,
          middle_name: form.middle_name || null,
          gender: form.gender,
          birth_date: form.birth_date || null,
          death_date: form.death_date || null,
          death_disposition: form.death_disposition as Person['death_disposition'],
          burial_place: form.burial_place || null,
          place: form.place || null,
          notes: form.notes || null,
          contacts: {
            phone: form.contact_phone,
            email: form.contact_email,
            line_anchors: person.contacts?.line_anchors ?? null
          }
        });
        setSaving(false);
      }}
    >
      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Фамилия</span>
          <Input value={form.last_name} onChange={(event) => setForm((prev) => ({ ...prev, last_name: event.target.value }))} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Имя</span>
          <Input value={form.first_name} onChange={(event) => setForm((prev) => ({ ...prev, first_name: event.target.value }))} />
        </label>
      </div>

      <label>
        <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Отчество</span>
        <Input value={form.middle_name} onChange={(event) => setForm((prev) => ({ ...prev, middle_name: event.target.value }))} />
      </label>

      {form.gender === 'female' ? (
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Девичья фамилия</span>
          <Input value={form.maiden_name} onChange={(event) => setForm((prev) => ({ ...prev, maiden_name: event.target.value }))} />
        </label>
      ) : null}

      {canSuggestFather ? (
        <Button variant="secondary" className="w-full text-xs" type="button" onClick={() => void onCreateSuggestedFather()}>
          Создать предполагаемого отца по отчеству
        </Button>
      ) : null}

      <label>
        <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Пол</span>
        <select
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          value={form.gender}
          onChange={(event) => setForm((prev) => ({ ...prev, gender: event.target.value as Person['gender'] }))}
        >
          <option value="unknown">Не указан</option>
          <option value="male">Мужской</option>
          <option value="female">Женский</option>
        </select>
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Дата рождения</span>
          <Input type="date" value={form.birth_date} onChange={(event) => setForm((prev) => ({ ...prev, birth_date: event.target.value }))} />
        </label>
        <label>
          <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Дата смерти</span>
          <Input type="date" value={form.death_date} onChange={(event) => setForm((prev) => ({ ...prev, death_date: event.target.value }))} />
        </label>
      </div>

      {form.death_date ? (
        <div className="grid grid-cols-2 gap-2">
          <label>
            <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Тип</span>
            <select
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              value={form.death_disposition}
              onChange={(event) =>
                setForm((prev) => ({ ...prev, death_disposition: event.target.value as Person['death_disposition'] }))
              }
            >
              <option value="unknown">Не указано</option>
              <option value="burial">Захоронение</option>
              <option value="cremation">Кремация</option>
            </select>
          </label>
          <label>
            <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">
              {form.death_disposition === 'cremation' ? 'Место (опционально)' : 'Место захоронения'}
            </span>
            <Input
              value={form.burial_place}
              onChange={(event) => setForm((prev) => ({ ...prev, burial_place: event.target.value }))}
            />
          </label>
        </div>
      ) : null}

      <label>
        <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Место</span>
        <Input value={form.place} onChange={(event) => setForm((prev) => ({ ...prev, place: event.target.value }))} />
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Телефон</span>
        <Input value={form.contact_phone} onChange={(event) => setForm((prev) => ({ ...prev, contact_phone: event.target.value }))} />
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Email</span>
        <Input type="email" value={form.contact_email} onChange={(event) => setForm((prev) => ({ ...prev, contact_email: event.target.value }))} />
      </label>

      <label>
        <span className="mb-1 block text-xs font-medium text-slate-500 dark:text-slate-300">Заметки</span>
        <textarea
          className="h-24 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          value={form.notes}
          onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))}
        />
      </label>

      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">Братья/сёстры (derived)</p>
        <div className="mt-2 space-y-2">
          {siblingRows.length ? (
            siblingRows.map((row) => (
              <div key={row.candidate.id} className="rounded-lg bg-slate-50 px-2 py-1 text-xs dark:bg-slate-800">
                <p className="font-semibold">{fullName(row.candidate)}</p>
                <p className="text-slate-600 dark:text-slate-300">{row.kind}: {row.labels}</p>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-300">Нет вычисленных братьев/сестёр</p>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">Связи: брак / развод / гражданский союз</p>
        <div className="mt-2 space-y-2">
          {spouseRelationships.map((relationship) => {
            const partnerId = relationship.from_person_id === person.id ? relationship.to_person_id : relationship.from_person_id;
            const partner = persons.find((entry) => entry.id === partnerId);
            const meta = (relationship.meta ?? {}) as SpouseMeta;
            return (
              <div key={relationship.id} className="rounded-lg bg-slate-50 p-2 text-xs dark:bg-slate-800">
                <p className="font-semibold">{partner ? fullName(partner) : `ID ${partnerId}`}</p>
                <p className="text-slate-600 dark:text-slate-300">
                  {meta.union_type === 'civil' ? 'Гражданский союз' : 'Брак'} · {meta.status === 'divorced' ? 'Развод' : 'Активен'}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <select
                    className="rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                    defaultValue={meta.union_type ?? 'marriage'}
                    onChange={(event) => {
                      const unionType = event.target.value as 'marriage' | 'civil';
                      void onPatchRelationship(relationship.id, { meta: { ...(relationship.meta ?? {}), union_type: unionType } });
                    }}
                  >
                    <option value="marriage">Брак</option>
                    <option value="civil">Гражданский союз</option>
                  </select>
                  <select
                    className="rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                    defaultValue={meta.status ?? 'active'}
                    onChange={(event) => {
                      const status = event.target.value as 'active' | 'divorced';
                      void onPatchRelationship(relationship.id, { meta: { ...(relationship.meta ?? {}), status } });
                    }}
                  >
                    <option value="active">Активен</option>
                    <option value="divorced">Развод</option>
                  </select>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Input
                    defaultValue={String(meta.marriage_year ?? '')}
                    placeholder="Год союза (обяз.)"
                    onBlur={(event) => {
                      const year = event.target.value.trim();
                      void onPatchRelationship(relationship.id, {
                        meta: { ...(relationship.meta ?? {}), marriage_year: /^\d{4}$/.test(year) ? Number(year) : null }
                      });
                    }}
                  />
                  <Input
                    defaultValue={String(meta.divorce_year ?? '')}
                    placeholder="Год развода"
                    onBlur={(event) => {
                      const year = event.target.value.trim();
                      void onPatchRelationship(relationship.id, {
                        meta: { ...(relationship.meta ?? {}), divorce_year: /^\d{4}$/.test(year) ? Number(year) : null }
                      });
                    }}
                  />
                </div>
                <Button variant="danger" className="mt-2 w-full text-xs" onClick={() => void onDeleteRelationship(relationship.id)}>
                  Удалить связь
                </Button>
              </div>
            );
          })}
        </div>

        <div className="mt-3 rounded-lg border border-dashed border-slate-300 p-2 dark:border-slate-700">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Создать союз</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            <select
              className="rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
              value={relForm.partnerId}
              onChange={(event) => setRelForm((prev) => ({ ...prev, partnerId: event.target.value }))}
            >
              <option value="">Выбрать партнёра</option>
              {partnerOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {fullName(option)}
                </option>
              ))}
            </select>
            <select
              className="rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
              value={relForm.union_type}
              onChange={(event) =>
                setRelForm((prev) => ({ ...prev, union_type: event.target.value as 'marriage' | 'civil' }))
              }
            >
              <option value="marriage">Брак</option>
              <option value="civil">Гражданский союз</option>
            </select>
            <select
              className="rounded-lg border border-slate-300 px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
              value={relForm.status}
              onChange={(event) =>
                setRelForm((prev) => ({ ...prev, status: event.target.value as 'active' | 'divorced' }))
              }
            >
              <option value="active">Активен</option>
              <option value="divorced">Развод</option>
            </select>
            <Input
              value={relForm.marriage_year}
              onChange={(event) => setRelForm((prev) => ({ ...prev, marriage_year: event.target.value }))}
              placeholder="Год союза (обяз.)"
            />
            <Input
              value={relForm.divorce_year}
              onChange={(event) => setRelForm((prev) => ({ ...prev, divorce_year: event.target.value }))}
              placeholder="Год развода"
            />
            <Input
              value={relForm.marriage_month}
              onChange={(event) => setRelForm((prev) => ({ ...prev, marriage_month: event.target.value }))}
              placeholder="Месяц союза"
            />
            <Input
              value={relForm.marriage_day}
              onChange={(event) => setRelForm((prev) => ({ ...prev, marriage_day: event.target.value }))}
              placeholder="День союза"
            />
            <Input
              value={relForm.divorce_month}
              onChange={(event) => setRelForm((prev) => ({ ...prev, divorce_month: event.target.value }))}
              placeholder="Месяц развода"
            />
            <Input
              value={relForm.divorce_day}
              onChange={(event) => setRelForm((prev) => ({ ...prev, divorce_day: event.target.value }))}
              placeholder="День развода"
            />
          </div>
          <Button
            className="mt-2 w-full text-xs"
            onClick={async () => {
              if (!relForm.partnerId) return;
              if (!/^\d{4}$/.test(relForm.marriage_year.trim())) return;
              const marriageDate =
                /^\d{1,2}$/.test(relForm.marriage_month) && /^\d{1,2}$/.test(relForm.marriage_day)
                  ? `${relForm.marriage_year.trim()}-${relForm.marriage_month.padStart(2, '0')}-${relForm.marriage_day.padStart(2, '0')}`
                  : null;
              const divorceDate =
                /^\d{4}$/.test(relForm.divorce_year.trim()) &&
                /^\d{1,2}$/.test(relForm.divorce_month) &&
                /^\d{1,2}$/.test(relForm.divorce_day)
                  ? `${relForm.divorce_year.trim()}-${relForm.divorce_month.padStart(2, '0')}-${relForm.divorce_day.padStart(2, '0')}`
                  : null;
              await onCreateRelationship({
                type: 'spouse',
                from_person_id: person.id,
                to_person_id: Number(relForm.partnerId),
                meta: {
                  union_type: relForm.union_type,
                  status: relForm.status,
                  marriage_year: Number(relForm.marriage_year),
                  marriage_date: marriageDate,
                  divorce_year: /^\d{4}$/.test(relForm.divorce_year.trim()) ? Number(relForm.divorce_year) : null,
                  divorce_date: divorceDate
                }
              });
              setRelForm({
                partnerId: '',
                union_type: 'marriage',
                status: 'active',
                marriage_year: String(new Date().getFullYear()),
                marriage_month: '',
                marriage_day: '',
                divorce_year: '',
                divorce_month: '',
                divorce_day: ''
              });
            }}
          >
            Добавить союз
          </Button>
        </div>
      </div>

      <Button type="submit" className="w-full" disabled={saving}>
        {saving ? 'Сохранение...' : 'Сохранить профиль'}
      </Button>

      <Button
        type="button"
        variant="danger"
        className="w-full"
        disabled={deleting}
        onClick={async () => {
          setDeleting(true);
          await onDeletePerson();
          setDeleting(false);
        }}
      >
        {deleting ? 'Удаление...' : 'Удалить родственника'}
      </Button>
    </form>
  );
};

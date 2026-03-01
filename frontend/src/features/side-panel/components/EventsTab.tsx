import { useMemo, useState } from 'react';

import type { Event } from '../../../entities/types';
import { Button } from '../../../shared/ui/Button';
import { Input } from '../../../shared/ui/Input';
import { formatDate } from '../../../shared/utils/date';

interface EventsTabProps {
  events: Event[];
  onCreateCustom: (payload: { text: string; event_date?: string }) => Promise<void>;
  onDeleteCustom: (eventId: number) => Promise<void>;
  onPatchEvent: (eventId: number, payload: { text?: string; event_date?: string; override_text?: string }) => Promise<void>;
}

export const EventsTab = ({ events, onCreateCustom, onDeleteCustom, onPatchEvent }: EventsTabProps) => {
  const [newText, setNewText] = useState('');
  const [newDate, setNewDate] = useState('');
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [editingText, setEditingText] = useState('');
  const [editingDate, setEditingDate] = useState('');
  const [template, setTemplate] = useState<'army' | 'school' | 'college' | 'university'>('army');
  const [tplName, setTplName] = useState('');
  const [tplAddress, setTplAddress] = useState('');
  const [tplFromYear, setTplFromYear] = useState('');
  const [tplToYear, setTplToYear] = useState('');
  const [tplSpeciality, setTplSpeciality] = useState('');
  const [showComposer, setShowComposer] = useState(false);

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => String(a.event_date).localeCompare(String(b.event_date))),
    [events]
  );

  return (
    <div className="space-y-4 px-1 pb-16 pt-1">
      <Button variant="secondary" className="w-full text-xs sm:text-sm" onClick={() => setShowComposer((prev) => !prev)}>
        {showComposer ? 'Скрыть редактор событий' : 'Показать редактор событий'}
      </Button>

      {showComposer ? (
        <form
          className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800"
          onSubmit={async (event) => {
            event.preventDefault();
            if (!newText.trim()) return;
            await onCreateCustom({ text: newText.trim(), event_date: newDate || undefined });
            setNewText('');
            setNewDate('');
          }}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">Добавить пользовательское событие</p>
          <Input
            className="mt-2"
            value={newText}
            onChange={(event) => setNewText(event.target.value)}
            placeholder="Текст события"
          />
          <Input className="mt-2" type="date" value={newDate} onChange={(event) => setNewDate(event.target.value)} />
          <Button className="mt-3 w-full" type="submit">
            Добавить событие
          </Button>
        </form>
      ) : null}

      {showComposer ? (
      <section className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-800">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-300">Шаблоны событий</p>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Button variant={template === 'army' ? 'primary' : 'secondary'} className="text-xs" onClick={() => setTemplate('army')}>
            Служба в армии
          </Button>
          <Button variant={template === 'school' ? 'primary' : 'secondary'} className="text-xs" onClick={() => setTemplate('school')}>
            Школа
          </Button>
          <Button variant={template === 'college' ? 'primary' : 'secondary'} className="text-xs" onClick={() => setTemplate('college')}>
            Колледж
          </Button>
          <Button
            variant={template === 'university' ? 'primary' : 'secondary'}
            className="text-xs"
            onClick={() => setTemplate('university')}
          >
            Университет
          </Button>
        </div>

        <Input
          className="mt-2"
          value={tplName}
          onChange={(event) => setTplName(event.target.value)}
          placeholder={template === 'army' ? 'Место службы' : 'Название учреждения'}
        />
        <Input className="mt-2" value={tplAddress} onChange={(event) => setTplAddress(event.target.value)} placeholder="Адрес (опционально)" />
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Input value={tplFromYear} onChange={(event) => setTplFromYear(event.target.value)} placeholder="Год начала" />
          <Input value={tplToYear} onChange={(event) => setTplToYear(event.target.value)} placeholder="Год окончания" />
        </div>
        {template !== 'army' ? (
          <Input
            className="mt-2"
            value={tplSpeciality}
            onChange={(event) => setTplSpeciality(event.target.value)}
            placeholder="Специальность (опционально)"
          />
        ) : null}
        <Button
          className="mt-2 w-full"
          onClick={async () => {
            if (!tplName.trim()) return;
            const years = [tplFromYear, tplToYear].filter(Boolean).join('-');
            const yearsPart = years ? ` (${years})` : '';
            const addressPart = tplAddress.trim() ? `, ${tplAddress.trim()}` : '';
            const specPart = tplSpeciality.trim() ? `. Специальность: ${tplSpeciality.trim()}` : '';
            const textPrefix =
              template === 'army'
                ? 'Служба в армии'
                : template === 'school'
                  ? 'Обучение в школе'
                  : template === 'college'
                    ? 'Обучение в колледже'
                    : 'Обучение в университете';
            await onCreateCustom({
              text: `${textPrefix}: ${tplName.trim()}${addressPart}${yearsPart}${specPart}`,
              event_date: newDate || undefined
            });
            setTplName('');
            setTplAddress('');
            setTplFromYear('');
            setTplToYear('');
            setTplSpeciality('');
          }}
        >
          Добавить по шаблону
        </Button>
      </section>
      ) : null}

      <div className="space-y-3 pr-1">
        {sortedEvents.map((event) => {
          const isEditing = editingEventId === event.id;

          return (
            <article key={event.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">{formatDate(event.event_date)}</p>

              {isEditing ? (
                <>
                  <Input
                    className="mt-2"
                    value={editingText}
                    onChange={(entry) => setEditingText(entry.target.value)}
                  />
                  <Input className="mt-2" type="date" value={editingDate} onChange={(entry) => setEditingDate(entry.target.value)} />
                  <div className="mt-2 flex gap-2">
                    <Button
                      className="flex-1"
                      onClick={async () => {
                        if (event.type === 'system') {
                          const currentText = event.display_text || event.text;
                          await onPatchEvent(event.id, {
                            override_text: editingText !== currentText ? editingText : undefined,
                            event_date: editingDate || undefined
                          });
                        } else {
                          await onPatchEvent(event.id, { text: editingText, event_date: editingDate || undefined });
                        }
                        setEditingEventId(null);
                      }}
                    >
                      Сохранить
                    </Button>
                    <Button variant="ghost" className="flex-1" onClick={() => setEditingEventId(null)}>
                      Отмена
                    </Button>
                  </div>
                </>
              ) : (
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">{event.display_text || event.text}</p>
              )}

              <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                <Button
                  variant="ghost"
                  className="text-xs"
                  onClick={() => {
                    setEditingEventId(event.id);
                    setEditingText(event.display_text || event.text);
                    setEditingDate(event.event_date ?? '');
                  }}
                >
                  {event.type === 'system' ? 'Переопределить текст' : 'Редактировать'}
                </Button>

                {event.is_deletable ? (
                  <Button variant="danger" className="text-xs" onClick={() => onDeleteCustom(event.id)}>
                    Удалить
                  </Button>
                ) : (
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-300">Системное событие</span>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

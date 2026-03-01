import { Download, Eye, EyeOff, GitBranchPlus, Redo2, RotateCcw, Share2, Trash2, Upload } from 'lucide-react';

import { Button } from '../../shared/ui/Button';

interface BoardToolbarProps {
  filterMode: 'all' | 'alive' | 'deceased';
  viewMode: 'tree' | 'timeline';
  cleanMode: boolean;
  bulkDeleteMode: boolean;
  selectedForDeleteCount: number;
  onCycleFilter: () => void;
  onToggleViewMode: () => void;
  onToggleCleanMode: () => void;
  onToggleBulkDeleteMode: () => void;
  onConfirmBulkDelete: () => void;
  onCreatePerson: () => void;
  onAutoLayout: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onExport: () => void;
  onImport: () => void;
}

export const BoardToolbar = ({
  filterMode,
  viewMode,
  cleanMode,
  bulkDeleteMode,
  selectedForDeleteCount,
  onCycleFilter,
  onToggleViewMode,
  onToggleCleanMode,
  onToggleBulkDeleteMode,
  onConfirmBulkDelete,
  onCreatePerson,
  onAutoLayout,
  onUndo,
  onRedo,
  onExport,
  onImport
}: BoardToolbarProps) => {
  return (
    <div className="absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
      <Button variant="secondary" className="gap-2" onClick={onCreatePerson}>
        <GitBranchPlus size={16} />
        Создать родственника
      </Button>

      <div className="h-6 w-px bg-slate-200 dark:bg-slate-700" />

      <Button variant="ghost" className="gap-2" onClick={onAutoLayout}>
        <Share2 size={16} />
        Собрать в дерево
      </Button>

      <Button variant="ghost" className="gap-2" onClick={onCycleFilter}>
        Фильтр: {filterMode === 'all' ? 'Все' : filterMode === 'alive' ? 'Живые' : 'Ушедшие'}
      </Button>
      <Button variant={viewMode === 'timeline' ? 'secondary' : 'ghost'} className="gap-2" onClick={onToggleViewMode}>
        Таймлайн
      </Button>
      <Button variant="ghost" className="gap-2" onClick={onToggleCleanMode}>
        {cleanMode ? <Eye size={16} /> : <EyeOff size={16} />}
        {cleanMode ? 'Панели ON' : 'Чистый вид'}
      </Button>

      <Button variant={bulkDeleteMode ? 'danger' : 'ghost'} className="gap-2" onClick={onToggleBulkDeleteMode}>
        <Trash2 size={16} />
        {bulkDeleteMode ? `Выбор: ${selectedForDeleteCount}` : 'Массовое удаление'}
      </Button>
      {bulkDeleteMode ? (
        <Button variant="danger" className="gap-2" onClick={onConfirmBulkDelete} disabled={selectedForDeleteCount === 0}>
          Удалить выбранные
        </Button>
      ) : null}

      <Button variant="ghost" className="gap-2" onClick={onUndo}>
        <RotateCcw size={16} />
        Отмена
      </Button>
      <Button variant="ghost" className="gap-2" onClick={onRedo}>
        <Redo2 size={16} />
        Повтор
      </Button>

      <Button variant="ghost" className="gap-2" onClick={onExport}>
        <Download size={16} />
        Экспорт
      </Button>
      <Button variant="ghost" className="gap-2" onClick={onImport}>
        <Upload size={16} />
        Импорт
      </Button>
    </div>
  );
};

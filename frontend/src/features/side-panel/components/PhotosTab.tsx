import type { Photo } from '../../../entities/types';
import { Button } from '../../../shared/ui/Button';

interface PhotosTabProps {
  photos: Photo[];
  onUpload: (file: File) => Promise<void>;
  onDelete: (photoId: number) => Promise<void>;
}

export const PhotosTab = ({ photos, onUpload, onDelete }: PhotosTabProps) => {
  return (
    <div className="space-y-4">
      <label className="block rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 transition hover:border-sky-400 hover:text-sky-700">
        Загрузить фото
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            await onUpload(file);
            event.target.value = '';
          }}
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        {photos.map((photo) => (
          <article key={photo.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <img src={photo.url} alt="person" className="h-24 w-full object-cover" />
            <div className="p-2">
              <Button variant="danger" className="w-full text-xs" onClick={() => onDelete(photo.id)}>
                Удалить
              </Button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};

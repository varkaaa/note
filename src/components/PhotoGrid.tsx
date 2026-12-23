import { useEffect, useState, useMemo } from 'react';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { getPhotoUrl } from '@/lib/photos';
import type { NotePhoto } from '@/lib/types';

interface Props {
  photos: NotePhoto[];
  onRemove?: (photo: NotePhoto) => void;
  size?: 'md' | 'lg';
}

function PhotoTile({
  photo,
  onRemove,
  onOpen,
}: {
  photo: NotePhoto;
  onRemove?: (p: NotePhoto) => void;
  onOpen: () => void;
}) {
  const [url, setUrl] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  useEffect(() => {
    let alive = true;
    getPhotoUrl(photo.storage_path).then(u => {if(alive){setUrl(u);setUnavailable(!u);}}).catch(() => {if(alive)setUnavailable(true);});
    return () => {
      alive = false;
    };
  }, [photo.storage_path]);

  return (
    <div className="relative group rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-800 aspect-square">
      {url && !unavailable ? (
        <img
          src={url}
          alt="Фото заметки"
          loading="lazy"
          onError={() => setUnavailable(true)}
          onClick={onOpen}
          className="w-full h-full object-cover cursor-zoom-in"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center text-xs text-neutral-500 text-center p-2">{unavailable ? 'Нет предпросмотра' : 'Загрузка…'}</div>
      )}
      {onRemove && (
        <button
          onClick={() => onRemove(photo)}
          aria-label="Удалить фото"
          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/55 backdrop-blur text-white flex items-center justify-center opacity-0 group-hover:opacity-100 max-md:opacity-100 transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export default function PhotoGrid({ photos, onRemove, size = 'md' }: Props) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [urls, setUrls] = useState<string[]>([]);

  const sorted = useMemo(() => [...photos].sort((a, b) => a.position - b.position), [photos]);
  const count = sorted.length;


  useEffect(() => {
    if (openIndex === null) return;
    let alive = true;
    Promise.all(sorted.map((p) => getPhotoUrl(p.storage_path))).then((u) => alive && setUrls(u)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [openIndex, sorted]);

  useEffect(() => {
    if (openIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenIndex(null);
      if (e.key === 'ArrowRight') setOpenIndex((i) => (i === null ? null : (i + 1) % count));
      if (e.key === 'ArrowLeft') setOpenIndex((i) => (i === null ? null : (i - 1 + count) % count));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openIndex, count]);

  if (count === 0) return null;
  return (
    <>
      <div className={`grid gap-2 ${size === 'lg' ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-3'}`}>
        {sorted.map((p, i) => (
          <PhotoTile
            key={p.id}
            photo={p}
            onRemove={onRemove}
            onOpen={() => setOpenIndex(i)}
          />
        ))}
      </div>

      {openIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={() => setOpenIndex(null)}
        >
          <button
            aria-label="Закрыть"
            className="absolute top-4 right-4 p-2 text-white/80 hover:text-white"
            onClick={() => setOpenIndex(null)}
          >
            <X className="w-6 h-6" />
          </button>
          {count > 1 && (
            <button
              aria-label="Предыдущее фото"
              className="absolute left-3 p-2 text-white/80 hover:text-white"
              onClick={(e) => {
                e.stopPropagation();
                setOpenIndex((i) => (i === null ? null : (i - 1 + count) % count));
              }}
            >
              <ChevronLeft className="w-7 h-7" />
            </button>
          )}
          {urls[openIndex] ? (
            <img
              src={urls[openIndex]}
              alt="Просмотр фото"
              onClick={(e) => e.stopPropagation()}
              className="max-w-[92vw] max-h-[88vh] object-contain rounded-lg"
            />
          ) : (
            <div className="w-12 h-12 rounded-full border-2 border-white/30 border-t-white animate-spin" />
          )}
          {count > 1 && (
            <button
              aria-label="Следующее фото"
              className="absolute right-3 p-2 text-white/80 hover:text-white"
              onClick={(e) => {
                e.stopPropagation();
                setOpenIndex((i) => (i === null ? null : (i + 1) % count));
              }}
            >
              <ChevronRight className="w-7 h-7" />
            </button>
          )}
        </div>
      )}
    </>
  );
}

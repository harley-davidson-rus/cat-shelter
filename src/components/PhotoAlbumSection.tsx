import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Camera, Images, Maximize2, Play, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { PhotoAlbumItem } from '../types';
import { MediaLightbox } from './MediaLightbox';
import { lockBodyScroll } from '../utils/bodyScrollLock';

interface PhotoAlbumSectionProps {
  photos: PhotoAlbumItem[];
}

const photoDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
};

export const PhotoAlbumSection: React.FC<PhotoAlbumSectionProps> = ({ photos }) => {
  const [isAlbumOpen, setIsAlbumOpen] = useState(false);
  const [activePhotoId, setActivePhotoId] = useState<string | null>(null);
  const sortedPhotos = useMemo(
    () => [...photos].sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt)),
    [photos],
  );
  const latestPhoto = sortedPhotos.find((item) => item.kind !== 'video');
  const lightboxItems = sortedPhotos.map((photo) => ({
    id: photo.id,
    kind: photo.kind === 'video' ? 'video' as const : 'photo' as const,
    url: photo.image,
    label: photo.caption || (photo.kind === 'video' ? 'Видео из передержки «Доброта для кота»' : 'Фотография из передержки «Доброта для кота»'),
  }));
  const photoCount = sortedPhotos.filter((item) => item.kind !== 'video').length;
  const videoCount = sortedPhotos.length - photoCount;
  const mediaCountLabel = [photoCount ? `${photoCount} фото` : '', videoCount ? `${videoCount} видео` : ''].filter(Boolean).join(' · ');

  useEffect(() => {
    if (!isAlbumOpen) return;
    return lockBodyScroll();
  }, [isAlbumOpen]);

  useEffect(() => {
    if (!isAlbumOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !activePhotoId) setIsAlbumOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [activePhotoId, isAlbumOpen]);

  return (
    <section id="photo-album" className="border-t border-amber-100 bg-gradient-to-b from-amber-50/70 to-white py-12 sm:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={() => sortedPhotos.length > 0 && setIsAlbumOpen(true)}
          disabled={sortedPhotos.length === 0}
          className="group relative grid w-full grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl border border-amber-200 bg-white p-6 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-amber-300 hover:shadow-xl disabled:transform-none disabled:cursor-default disabled:hover:border-amber-200 disabled:hover:shadow-sm sm:p-8 lg:grid-cols-[minmax(0,1fr)_20rem]"
        >
          <span className="absolute -right-10 -top-14 h-44 w-44 rounded-full bg-amber-100/70 transition-transform duration-500 group-hover:scale-110" />
          <span className="relative min-w-0">
            <span className="flex min-w-0 items-start gap-4 sm:items-center">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-lg shadow-amber-500/20 sm:h-16 sm:w-16">
                <Images className="h-7 w-7 sm:h-8 sm:w-8" />
              </span>
              <span className="min-w-0">
                <span className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-bold text-amber-700">
                  <Camera className="h-3.5 w-3.5" /> Свежие кадры из жизни подопечных
                </span>
                <span className="block font-heading text-2xl font-extrabold tracking-tight text-stone-900 sm:text-3xl">Фотоальбом «Доброта для кота»</span>
                <span className="mt-1 block max-w-2xl text-xs text-stone-500 sm:text-sm">
                  {sortedPhotos.length > 0
                    ? `Будни передержки, новые знакомства и маленькие радости наших котиков · ${mediaCountLabel}`
                    : 'Новые фотографии скоро появятся — мы готовим свежие кадры из передержки.'}
                </span>
              </span>
            </span>
            {sortedPhotos.length > 0 && (
              <span className="mt-5 inline-flex shrink-0 items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white transition group-hover:bg-amber-600">
                Открыть фотоальбом <ArrowRight className="h-4 w-4" />
              </span>
            )}
          </span>

          {latestPhoto && (
            <span className="relative block aspect-[4/3] w-full overflow-hidden rounded-2xl bg-stone-100 shadow-lg ring-1 ring-stone-200">
              <img src={latestPhoto.image} alt={latestPhoto.caption || 'Последняя фотография из передержки'} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <span className="absolute left-3 top-3 rounded-full bg-amber-500 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white shadow-sm">Новое фото</span>
              <span className="absolute inset-x-0 bottom-0 p-4 text-white">
                {latestPhoto.caption && <span className="line-clamp-2 block text-sm font-bold">{latestPhoto.caption}</span>}
                <span className="mt-1 flex items-center gap-1 text-xs text-white/80"><CalendarDays className="h-3.5 w-3.5" />{photoDate(latestPhoto.createdAt)}</span>
              </span>
            </span>
          )}
        </button>
      </div>

      {isAlbumOpen && createPortal(
        <div className="fixed inset-0 z-[100] flex flex-col bg-stone-100" role="dialog" aria-modal="true" aria-label="Фотоальбом Доброта для кота">
          <header className="shrink-0 border-b border-stone-200 bg-white/95 px-4 py-4 shadow-sm backdrop-blur-md sm:px-6">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white"><Images className="h-5 w-5" /></span>
                <div className="min-w-0">
                  <h2 className="truncate font-heading text-lg font-black text-stone-900 sm:text-2xl">Фотоальбом «Доброта для кота»</h2>
                  <p className="text-xs text-stone-500">{mediaCountLabel}</p>
                </div>
              </div>
              <button type="button" onClick={() => setIsAlbumOpen(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-700 transition hover:bg-stone-200" aria-label="Закрыть фотоальбом" title="Закрыть">
                <X className="h-5 w-5" />
              </button>
            </div>
          </header>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {sortedPhotos.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setActivePhotoId(photo.id)}
                  className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-stone-200 text-left shadow-sm ring-1 ring-stone-200 transition hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                  aria-label={`Открыть ${photo.kind === 'video' ? 'видео' : 'фотографию'}${photo.caption ? `: ${photo.caption}` : ''}`}
                >
                  {photo.kind === 'video'
                    ? <video src={photo.image} muted playsInline preload="metadata" className="h-full w-full bg-black object-cover transition duration-500 group-hover:scale-105" />
                    : <img src={photo.image} alt={photo.caption || 'Фото из передержки'} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                  {photo.kind === 'video' && <span className="absolute inset-0 flex items-center justify-center"><span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/95 text-white shadow-xl"><Play className="h-5 w-5 fill-white" /></span></span>}
                  <span className="absolute right-3 top-3 rounded-full bg-black/35 p-2 text-white opacity-0 backdrop-blur-sm transition group-hover:opacity-100"><Maximize2 className="h-4 w-4" /></span>
                  <span className="absolute inset-x-0 bottom-0 p-3 text-white">
                    {photo.caption && <span className="line-clamp-2 block text-xs font-bold sm:text-sm">{photo.caption}</span>}
                    <span className="mt-1 flex items-center gap-1 text-[10px] text-white/75 sm:text-xs"><CalendarDays className="h-3 w-3" />{photoDate(photo.createdAt)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          {activePhotoId && <MediaLightbox items={lightboxItems} initialItemId={activePhotoId} onClose={() => setActivePhotoId(null)} />}
        </div>,
        document.body,
      )}
    </section>
  );
};

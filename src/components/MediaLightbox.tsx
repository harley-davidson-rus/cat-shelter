import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Image as ImageIcon, Play, Video, X } from 'lucide-react';
import { createPortal } from 'react-dom';

export interface LightboxMediaItem {
  id: string;
  kind: 'photo' | 'video';
  url: string;
  label?: string;
}

interface MediaLightboxProps {
  items: LightboxMediaItem[];
  initialItemId: string;
  onClose: () => void;
}

export const MediaLightbox: React.FC<MediaLightboxProps> = ({ items, initialItemId, onClose }) => {
  const initialIndex = Math.max(0, items.findIndex((item) => item.id === initialItemId));
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swipeWidth = useRef(0);
  const swipeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const thumbnailsRef = useRef<HTMLDivElement | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isSwipeAnimating, setIsSwipeAnimating] = useState(false);
  const current = items[activeIndex] || items[0];
  const previous = activeIndex > 0 ? activeIndex - 1 : null;
  const next = activeIndex < items.length - 1 ? activeIndex + 1 : null;
  const photoIndexes = useMemo(() => items.flatMap((item, index) => item.kind === 'photo' ? [index] : []), [items]);
  const videoIndexes = useMemo(() => items.flatMap((item, index) => item.kind === 'video' ? [index] : []), [items]);

  const accessibleLabel = useMemo(() => current?.label || (current?.kind === 'photo' ? 'Фотография' : 'Видео'), [current]);
  const swipeTransition = isSwipeAnimating
    ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)'
    : 'none';

  const finishSwipe = (direction: 'previous' | 'next' | null) => {
    touchStart.current = null;
    setIsSwipeAnimating(true);

    if (!direction) {
      setSwipeOffset(0);
      swipeTimer.current = setTimeout(() => setIsSwipeAnimating(false), 220);
      return;
    }

    const targetIndex = direction === 'next'
      ? Math.min(activeIndex + 1, items.length - 1)
      : Math.max(activeIndex - 1, 0);
    const distance = swipeWidth.current || window.innerWidth;
    setSwipeOffset(direction === 'next' ? -distance : distance);
    swipeTimer.current = setTimeout(() => {
      setActiveIndex(targetIndex);
      setSwipeOffset(0);
      setIsSwipeAnimating(false);
    }, 220);
  };

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowLeft' && previous !== null && !isSwipeAnimating) finishSwipe('previous');
      if (event.key === 'ArrowRight' && next !== null && !isSwipeAnimating) finishSwipe('next');
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [activeIndex, isSwipeAnimating, items.length, next, onClose, previous]);

  useEffect(() => () => {
    if (swipeTimer.current) clearTimeout(swipeTimer.current);
  }, []);

  useEffect(() => {
    const thumbnail = thumbnailsRef.current?.querySelector<HTMLElement>(`[data-media-index="${activeIndex}"]`);
    const container = thumbnailsRef.current;
    if (!container || !thumbnail) return;
    container.scrollTo({
      left: thumbnail.offsetLeft - (container.clientWidth - thumbnail.clientWidth) / 2,
      behavior: 'smooth',
    });
  }, [activeIndex]);

  useEffect(() => {
    if (activeIndex >= items.length) setActiveIndex(Math.max(0, items.length - 1));
  }, [activeIndex, items.length]);

  if (!current) return null;

  const selectMediaKind = (kind: LightboxMediaItem['kind']) => {
    const indexes = kind === 'photo' ? photoIndexes : videoIndexes;
    if (indexes.length === 0 || current.kind === kind) return;
    setActiveIndex(indexes[0]);
  };

  const renderMedia = (item: LightboxMediaItem, isCurrent: boolean) => item.kind === 'photo' ? (
    <img src={item.url} alt={isCurrent ? accessibleLabel : ''} className="max-h-full max-w-full rounded-2xl border border-white/10 object-contain shadow-2xl" />
  ) : (
    <video
      key={item.id}
      src={item.url}
      controls={isCurrent}
      autoPlay={isCurrent}
      muted={!isCurrent}
      playsInline
      preload="metadata"
      className="max-h-full max-w-full rounded-2xl border border-white/10 object-contain shadow-2xl"
    />
  );

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex flex-col items-center justify-center bg-black/95 px-3 pb-24 pt-16 backdrop-blur-md sm:px-6 sm:pb-24 sm:pt-16"
      role="dialog"
      aria-modal="true"
      aria-label={`Полноэкранный просмотр: ${accessibleLabel}`}
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="absolute right-4 top-4 z-20 flex items-center gap-3">
        <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/75">{activeIndex + 1} из {items.length}</span>
        <button type="button" onClick={onClose} className="rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20" title="Закрыть (Esc)" aria-label="Закрыть полноэкранный просмотр"><X className="h-6 w-6" /></button>
      </div>

      {photoIndexes.length > 0 && videoIndexes.length > 0 && (
        <div
          className="absolute left-3 top-4 z-20 flex items-center gap-1 rounded-xl bg-black/70 p-1 backdrop-blur-md sm:left-4"
          role="tablist"
          aria-label="Тип медиа"
          onMouseDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            role="tab"
            aria-selected={current.kind === 'photo'}
            onClick={() => selectMediaKind('photo')}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${current.kind === 'photo' ? 'bg-white text-stone-900 shadow-sm' : 'text-white/80 hover:text-white'}`}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Фото ({photoIndexes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={current.kind === 'video'}
            onClick={() => selectMediaKind('video')}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${current.kind === 'video' ? 'bg-amber-500 text-white shadow-sm' : 'text-white/80 hover:text-white'}`}
          >
            <Video className="h-3.5 w-3.5" />
            Видео ({videoIndexes.length})
          </button>
        </div>
      )}

      <div
        className="relative flex h-full w-full touch-pan-y select-none items-center justify-center overflow-hidden"
        onMouseDown={(event) => event.stopPropagation()}
        onTouchStart={(event) => {
          if (isSwipeAnimating) return;
          if (swipeTimer.current) clearTimeout(swipeTimer.current);
          const touch = event.touches[0];
          touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
          swipeWidth.current = event.currentTarget.getBoundingClientRect().width;
          setSwipeOffset(0);
        }}
        onTouchMove={(event) => {
          const start = touchStart.current;
          const touch = event.touches[0];
          if (!start || !touch || isSwipeAnimating || items.length < 2) return;
          const deltaX = touch.clientX - start.x;
          const deltaY = touch.clientY - start.y;
          if (Math.abs(deltaX) <= Math.abs(deltaY)) return;
          const atEdge = (deltaX > 0 && previous === null) || (deltaX < 0 && next === null);
          setSwipeOffset(atEdge ? deltaX * 0.22 : deltaX);
        }}
        onTouchEnd={(event) => {
          const start = touchStart.current;
          const touch = event.changedTouches[0];
          if (!start || !touch || items.length < 2) {
            finishSwipe(null);
            return;
          }
          const deltaX = touch.clientX - start.x;
          const deltaY = touch.clientY - start.y;
          const isHorizontalSwipe = Math.abs(deltaX) >= 48 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2;
          if (isHorizontalSwipe && deltaX < 0 && next !== null) finishSwipe('next');
          else if (isHorizontalSwipe && deltaX > 0 && previous !== null) finishSwipe('previous');
          else finishSwipe(null);
        }}
        onTouchCancel={() => finishSwipe(null)}
      >
        {previous !== null && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            style={{ transform: `translate3d(calc(-100% + ${swipeOffset}px), 0, 0)`, transition: swipeTransition }}
          >
            {renderMedia(items[previous], false)}
          </div>
        )}
        <div
          className="absolute inset-0 flex items-center justify-center"
          style={{ transform: `translate3d(${swipeOffset}px, 0, 0)`, transition: swipeTransition }}
        >
          {renderMedia(current, true)}
        </div>
        {next !== null && (
          <div
            className="pointer-events-none absolute inset-0 flex items-center justify-center"
            style={{ transform: `translate3d(calc(100% + ${swipeOffset}px), 0, 0)`, transition: swipeTransition }}
          >
            {renderMedia(items[next], false)}
          </div>
        )}

        {previous !== null && <button type="button" onClick={() => finishSwipe('previous')} className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 sm:flex" aria-label="Предыдущий файл"><ChevronLeft className="h-7 w-7" /></button>}
        {next !== null && <button type="button" onClick={() => finishSwipe('next')} className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 sm:flex" aria-label="Следующий файл"><ChevronRight className="h-7 w-7" /></button>}
      </div>

      {items.length > 1 && (
        <div ref={thumbnailsRef} className="absolute bottom-4 left-1/2 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 overflow-x-auto scroll-smooth rounded-2xl border border-white/10 bg-stone-900/90 p-2" onMouseDown={(event) => event.stopPropagation()}>
          {items.map((item, index) => (
            <button key={item.id} data-media-index={index} type="button" onClick={() => setActiveIndex(index)} className={`relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 bg-stone-900 transition ${activeIndex === index ? 'scale-105 border-amber-400 shadow-md' : 'border-transparent opacity-60 hover:opacity-100'}`} aria-label={`Открыть файл ${index + 1}`}>
              {item.kind === 'photo' ? <img src={item.url} alt="" className="h-full w-full object-cover" /> : <><video src={item.url} muted preload="metadata" className="h-full w-full object-cover opacity-60" /><span className="absolute inset-0 flex items-center justify-center"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-white shadow-md"><Play className="h-3 w-3 fill-white" /></span></span></>}
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body,
  );
};

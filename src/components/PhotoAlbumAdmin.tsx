import React, { useEffect, useRef, useState } from 'react';
import { Camera, Images, Save, Trash2, Upload, Video } from 'lucide-react';
import { PhotoAlbumItem } from '../types';
import { compressImageFile } from '../utils/storage';

interface PhotoAlbumAdminProps {
  photos: PhotoAlbumItem[];
  onSave: (photos: PhotoAlbumItem[]) => Promise<void>;
}

const newMediaId = (index: number) => {
  const uuid = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${index}-${Math.random().toString(16).slice(2)}`;
  return `album-${uuid}`;
};

const readFileAsDataUrl = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('File read failed'));
  reader.onerror = () => reject(new Error('File read failed'));
  reader.readAsDataURL(file);
});

const getVideoDuration = (file: File) => new Promise<number>((resolve, reject) => {
  const video = document.createElement('video');
  const objectUrl = URL.createObjectURL(file);
  video.preload = 'metadata';
  video.onloadedmetadata = () => {
    const duration = video.duration;
    URL.revokeObjectURL(objectUrl);
    Number.isFinite(duration) ? resolve(duration) : reject(new Error('Video duration unavailable'));
  };
  video.onerror = () => {
    URL.revokeObjectURL(objectUrl);
    reject(new Error('Video duration unavailable'));
  };
  video.src = objectUrl;
});

export const PhotoAlbumAdmin: React.FC<PhotoAlbumAdminProps> = ({ photos, onSave }) => {
  const [drafts, setDrafts] = useState<PhotoAlbumItem[]>(photos);
  const [newCaption, setNewCaption] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDrafts(photos), [photos]);

  const save = async (next: PhotoAlbumItem[], successText: string) => {
    setIsSaving(true);
    setMessage(null);
    try {
      await onSave(next);
      setMessage({ type: 'success', text: successText });
    } catch {
      setMessage({ type: 'error', text: 'Не удалось сохранить фотоальбом. Попробуйте ещё раз.' });
      throw new Error('Photo album save failed');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFiles = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (!files.length) return;
    if (files.some((file) => !file.type.startsWith('image/') && !file.type.startsWith('video/'))) {
      setMessage({ type: 'error', text: 'Выберите фотографии или видео.' });
      return;
    }
    if (files.length > 12 || drafts.length + files.length > 80) {
      setMessage({ type: 'error', text: 'За один раз можно добавить до 12 файлов, всего в альбоме — до 80.' });
      return;
    }
    if (files.some((file) => file.type.startsWith('video/') && file.size > 8 * 1024 * 1024)) {
      setMessage({ type: 'error', text: 'Размер каждого видео не должен превышать 8 МБ.' });
      return;
    }
    if (files.reduce((sum, file) => sum + file.size, 0) > 40 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'Общий размер выбранных файлов не должен превышать 40 МБ.' });
      return;
    }

    setIsSaving(true);
    setMessage(null);
    try {
      const videoFiles = files.filter((file) => file.type.startsWith('video/'));
      const durations = await Promise.all(videoFiles.map(getVideoDuration));
      if (durations.some((duration) => duration > 60)) {
        setMessage({ type: 'error', text: 'Можно добавлять видео длительностью до 60 секунд.' });
        return;
      }
      const media = await Promise.all(files.map(async (file) => ({
        kind: file.type.startsWith('video/') ? 'video' as const : 'photo' as const,
        url: file.type.startsWith('video/')
          ? await readFileAsDataUrl(file)
          : await compressImageFile(file, 1600, 0.82),
      })));
      if (media.some((item) => !item.url)) throw new Error('Media processing failed');
      const createdAt = new Date().toISOString();
      const added = media.map((item, index): PhotoAlbumItem => ({
        id: newMediaId(index),
        kind: item.kind,
        image: item.url,
        caption: newCaption.trim(),
        createdAt,
      }));
      await onSave([...added, ...drafts]);
      setNewCaption('');
      setMessage({ type: 'success', text: `Добавлено файлов: ${added.length}.` });
    } catch {
      setMessage({ type: 'error', text: 'Не удалось обработать или загрузить выбранные файлы.' });
    } finally {
      setIsSaving(false);
    }
  };

  const saveCaptions = async () => {
    try {
      await save(drafts.map((item) => ({ ...item, caption: item.caption.trim() })), 'Подписи сохранены.');
    } catch {}
  };

  const removePhoto = async (photo: PhotoAlbumItem) => {
    if (!window.confirm(`Удалить ${photo.kind === 'video' ? 'это видео' : 'эту фотографию'} из альбома?`)) return;
    const next = drafts.filter((item) => item.id !== photo.id);
    try {
      await save(next, `${photo.kind === 'video' ? 'Видео удалено' : 'Фотография удалена'} из альбома.`);
    } catch {}
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-stone-50">
      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
            <Camera className="h-3.5 w-3.5 text-amber-600" />
            Публичный раздел сайта
          </div>
          <h4 className="font-heading text-xl font-black text-stone-900">Фотоальбом «Доброта для кота»</h4>
          <p className="mt-1 text-sm text-stone-500">Добавляйте свежие фотографии и короткие видео из передержки. Все материалы показываются в одной ленте.</p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs sm:p-5">
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-600">Подпись к новым материалам</label>
          <textarea
            value={newCaption}
            onChange={(event) => setNewCaption(event.target.value.slice(0, 300))}
            placeholder="Например: Утро в передержке — котики встречают волонтёров"
            rows={2}
            className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-sm text-stone-900 outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-100"
          />
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <input ref={inputRef} type="file" accept="image/*,video/mp4,video/webm,video/ogg,video/quicktime" multiple onChange={handleFiles} className="hidden" />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={isSaving || drafts.length >= 80}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-wait disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              {isSaving ? 'Сохраняем…' : 'Добавить фото или видео'}
            </button>
            <span className="text-xs text-stone-500">До 12 файлов · фото или видео до 60 секунд и 8 МБ · {drafts.length}/80</span>
          </div>
        </div>

        {message && (
          <div className={`rounded-xl border px-4 py-3 text-sm font-semibold ${message.type === 'success' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}`}>
            {message.text}
          </div>
        )}

          {drafts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
              <Images className="mx-auto mb-3 h-10 w-10 text-stone-300" />
              <p className="font-bold text-stone-700">В альбоме пока нет материалов</p>
              <p className="mt-1 text-sm text-stone-500">Добавьте первые актуальные кадры из передержки.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 pb-2 sm:grid-cols-2 lg:grid-cols-3">
              {drafts.map((photo) => (
                <article key={photo.id} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs">
                  <div className="relative aspect-[4/3] bg-stone-100">
                    {photo.kind === 'video'
                      ? <video src={photo.image} controls playsInline preload="metadata" className="h-full w-full bg-black object-contain" />
                      : <img src={photo.image} alt="" className="h-full w-full object-cover" />}
                    <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-1 text-[10px] font-bold text-white">
                      {photo.kind === 'video' ? <><Video className="h-3 w-3" /> Видео</> : <><Images className="h-3 w-3" /> Фото</>}
                    </span>
                  </div>
                  <div className="space-y-3 p-3">
                    <textarea
                      value={photo.caption}
                      onChange={(event) => setDrafts((items) => items.map((item) => item.id === photo.id ? { ...item, caption: event.target.value.slice(0, 300) } : item))}
                      placeholder={photo.kind === 'video' ? 'Подпись к видео' : 'Подпись к фотографии'}
                      rows={2}
                      className="w-full resize-y rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-800 outline-none focus:border-amber-400 focus:bg-white"
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] text-stone-400">{new Date(photo.createdAt).toLocaleDateString('ru-RU')}</span>
                      <button type="button" onClick={() => removePhoto(photo)} disabled={isSaving} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">
                        <Trash2 className="h-3.5 w-3.5" /> Удалить
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {drafts.length > 0 && (
        <div className="relative z-20 shrink-0 border-t border-stone-200 bg-white px-4 py-3 shadow-[0_-8px_24px_-16px_rgba(28,25,23,0.5)] sm:px-6">
          <div className="mx-auto flex max-w-6xl justify-end">
              <button type="button" onClick={saveCaptions} disabled={isSaving} className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-stone-800 disabled:opacity-60">
                <Save className="h-4 w-4 text-amber-400" />
                {isSaving ? 'Сохранение…' : 'Сохранить подписи'}
              </button>
          </div>
        </div>
      )}
    </div>
  );
};

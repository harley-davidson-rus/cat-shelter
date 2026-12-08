import React, { useEffect, useRef, useState } from 'react';
import { Camera, Images, Save, Trash2, Upload, Video, X } from 'lucide-react';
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
  const [isAddFormOpen, setIsAddFormOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const photoCaptureInputRef = useRef<HTMLInputElement>(null);
  const videoCaptureInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => setDrafts(photos), [photos]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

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

  const selectFile = (file?: File) => {
    setFormError(null);
    if (!file) return;
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setSelectedFile(null);
      setFormError('Выберите фотографию или видео.');
      return;
    }
    if (file.type.startsWith('video/') && file.size > 8 * 1024 * 1024) {
      setSelectedFile(null);
      setFormError('Размер видео не должен превышать 8 МБ.');
      return;
    }
    setSelectedFile(file);
  };

  const handleFileInput = (event: React.ChangeEvent<HTMLInputElement>) => {
    selectFile(event.target.files?.[0]);
    event.target.value = '';
  };

  const closeAddForm = () => {
    if (isSaving) return;
    setIsAddFormOpen(false);
    setSelectedFile(null);
    setNewCaption('');
    setFormError(null);
    setIsDragging(false);
  };

  const handleAddMaterial = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedFile) {
      setFormError('Сначала выберите фотографию или видео.');
      return;
    }
    if (drafts.length >= 80) {
      setFormError('В альбоме уже достигнут лимит — 80 материалов.');
      return;
    }

    setIsSaving(true);
    setFormError(null);
    setMessage(null);
    try {
      if (selectedFile.type.startsWith('video/') && await getVideoDuration(selectedFile) > 60) {
        setFormError('Можно добавлять видео длительностью до 60 секунд.');
        return;
      }
      const kind = selectedFile.type.startsWith('video/') ? 'video' as const : 'photo' as const;
      const image = kind === 'video'
        ? await readFileAsDataUrl(selectedFile)
        : await compressImageFile(selectedFile, 1600, 0.82);
      if (!image) throw new Error('Media processing failed');
      const added: PhotoAlbumItem = {
        id: newMediaId(0),
        kind,
        image,
        caption: newCaption.trim(),
        createdAt: new Date().toISOString(),
      };
      const next = [added, ...drafts];
      await onSave(next);
      setDrafts(next);
      setMessage({ type: 'success', text: kind === 'video' ? 'Видео добавлено в альбом.' : 'Фотография добавлена в альбом.' });
      setIsAddFormOpen(false);
      setSelectedFile(null);
      setNewCaption('');
    } catch {
      setFormError('Не удалось обработать или загрузить выбранный файл.');
    } finally {
      setIsSaving(false);
    }
  };

  const saveCaptions = async () => {
    try {
      await save(drafts.map((item) => ({ ...item, caption: item.caption.trim() })), 'Подпись сохранена.');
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
    <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-stone-50">
      {isAddFormOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-stone-950/65 p-3 backdrop-blur-sm sm:p-6" role="dialog" aria-modal="true" aria-labelledby="add-album-material-title">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl">
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-100 bg-stone-50/70 px-4 py-4 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
                  <Camera className="h-5 w-5" />
                </div>
                <div>
                  <h3 id="add-album-material-title" className="font-heading text-base font-bold leading-tight text-stone-900 sm:text-lg">Добавить материал в фотоальбом</h3>
                  <p className="text-xs text-stone-500">Выберите одно фото или видео и добавьте подпись</p>
                </div>
              </div>
              <button type="button" onClick={closeAddForm} disabled={isSaving} className="shrink-0 rounded-full p-2 text-stone-600 transition-colors hover:bg-stone-200 disabled:opacity-50" aria-label="Закрыть форму">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleAddMaterial} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 text-sm text-stone-700 sm:p-6">
                {formError && (
                  <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-medium text-rose-800">{formError}</div>
                )}

                <div className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-stone-900">Фото или видео</label>
                    <span className="text-xs text-stone-500">Видео до 60 секунд и 8 МБ</span>
                  </div>
                  <input ref={inputRef} type="file" accept="image/*,video/mp4,video/webm,video/ogg,video/quicktime" onChange={handleFileInput} className="hidden" />
                  <input ref={photoCaptureInputRef} type="file" accept="image/*" capture="environment" onChange={handleFileInput} className="hidden" />
                  <input ref={videoCaptureInputRef} type="file" accept="video/*" capture="environment" onChange={handleFileInput} className="hidden" />

                  <div className="grid grid-cols-1 gap-2 sm:hidden">
                    <button type="button" onClick={() => photoCaptureInputRef.current?.click()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-white hover:bg-amber-600">
                      <Camera className="h-5 w-5" /> Сделать фото
                    </button>
                    <button type="button" onClick={() => videoCaptureInputRef.current?.click()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-3 text-sm font-bold text-white hover:bg-stone-800">
                      <Video className="h-5 w-5" /> Снять видео
                    </button>
                    <button type="button" onClick={() => inputRef.current?.click()} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-bold text-stone-800 hover:border-amber-400 hover:bg-amber-50">
                      <Upload className="h-5 w-5 text-amber-600" /> Выбрать из галереи
                    </button>
                  </div>

                  <div
                    onDragOver={(event) => { event.preventDefault(); setIsDragging(true); }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={(event) => {
                      event.preventDefault();
                      setIsDragging(false);
                      selectFile(event.dataTransfer.files?.[0]);
                    }}
                    onClick={() => inputRef.current?.click()}
                    className={`hidden cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors sm:flex ${isDragging ? 'border-amber-500 bg-amber-50/60' : 'border-stone-300 bg-stone-50/50 hover:border-amber-400 hover:bg-amber-50/20'}`}
                  >
                    <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
                      <Upload className="h-6 w-6" />
                    </div>
                    <p className="text-sm font-bold text-stone-800">Выберите фотографию или видео</p>
                    <p className="mt-1 text-xs text-stone-500">Нажмите здесь или перетащите файл в эту область</p>
                  </div>

                  {selectedFile && previewUrl && (
                    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
                      <div className="relative aspect-video bg-stone-950">
                        {selectedFile.type.startsWith('video/')
                          ? <video src={previewUrl} controls playsInline preload="metadata" className="h-full w-full object-contain" />
                          : <img src={previewUrl} alt="Предпросмотр выбранного материала" className="h-full w-full object-contain" />}
                        <button type="button" onClick={() => setSelectedFile(null)} className="absolute right-2 top-2 rounded-full bg-stone-950/75 p-2 text-white shadow-lg hover:bg-stone-950" aria-label="Убрать выбранный файл">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                      <div className="truncate bg-white px-3 py-2 text-xs font-medium text-stone-600">{selectedFile.name}</div>
                    </div>
                  )}
                </div>

                <div>
                  <label htmlFor="album-material-caption" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-700">Подпись</label>
                  <textarea
                    id="album-material-caption"
                    value={newCaption}
                    onChange={(event) => setNewCaption(event.target.value.slice(0, 300))}
                    placeholder="Например: Утро в передержке — котики встречают волонтёров"
                    rows={3}
                    className="w-full resize-y rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
                  />
                </div>
              </div>

              <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-stone-200 bg-white px-4 py-3 sm:flex-row sm:justify-end sm:px-6">
                <button type="button" onClick={closeAddForm} disabled={isSaving} className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-50 disabled:opacity-50">Отмена</button>
                <button type="submit" disabled={isSaving || !selectedFile} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50">
                  <Upload className="h-4 w-4" /> {isSaving ? 'Добавляем…' : 'Добавить в альбом'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-6xl space-y-5">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                <Camera className="h-3.5 w-3.5 text-amber-600" />
                Публичный раздел сайта
              </div>
              <h4 className="font-heading text-xl font-black text-stone-900">Фотоальбом «Доброта для кота»</h4>
              <p className="mt-1 text-sm text-stone-500">Добавляйте свежие фотографии и короткие видео из передержки. Все материалы показываются в одной ленте.</p>
            </div>
            <div className="shrink-0">
              <button
                type="button"
                onClick={() => { setIsAddFormOpen(true); setFormError(null); }}
                disabled={isSaving || drafts.length >= 80}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Upload className="h-4 w-4" /> Добавить фото или видео
              </button>
              <p className="mt-1.5 text-right text-[11px] text-stone-400">{drafts.length}/80 материалов</p>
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
                      <div className="flex items-center gap-1">
                        <button type="button" onClick={saveCaptions} disabled={isSaving} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-stone-700 transition hover:bg-stone-100 disabled:opacity-50">
                          <Save className="h-3.5 w-3.5 text-amber-500" /> Сохранить
                        </button>
                        <button type="button" onClick={() => removePhoto(photo)} disabled={isSaving} className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-rose-600 transition hover:bg-rose-50 disabled:opacity-50">
                          <Trash2 className="h-3.5 w-3.5" /> Удалить
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

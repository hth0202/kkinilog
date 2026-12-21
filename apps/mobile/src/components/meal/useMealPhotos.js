import { useRef, useState } from 'react';
import {
  useAppStore, getPlatform, putPhoto, compressImage, photoErrorMessage, MAX_PHOTOS_PER_MEAL,
} from '@kkinilog/core';
import { usePhotoSession } from '../../hooks/usePhotoSession';

export function useMealPhotos({ draft, setDraft, showToast }) {
  const loadPhoto = useAppStore((s) => s.loadPhoto);
  const photoSession = usePhotoSession();

  const cameraRef = useRef(null);
  const galleryRef = useRef(null);
  const replaceRef = useRef(null);
  const processingRef = useRef(false);

  const [photoCache, setPhotoCache] = useState({});
  const [photoIdx, setPhotoIdx] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [processing, setProcessing] = useState(false);

  function loadExistingPhotos(photos = []) {
    photos.forEach(async (id) => {
      const url = await loadPhoto(id);
      setPhotoCache((c) => ({ ...c, [id]: url }));
    });
  }

  async function processFiles(files, replace = false) {
    if (processingRef.current || !files.length || !draft) return;
    processingRef.current = true;
    setProcessing(true);
    try {
      const currentPhotos = draft.photos ?? [];
      const toProcess = replace ? files.slice(0, 1) : files.slice(0, MAX_PHOTOS_PER_MEAL - currentPhotos.length);
      if (files.length > toProcess.length) {
        showToast(`사진은 최대 ${MAX_PHOTOS_PER_MEAL}장까지예요. ${toProcess.length}장만 추가해요`);
      }
      const newIds = [];
      const newUrls = [];
      for (const file of toProcess) {
        try {
          const dataUrl = await compressImage(file);
          const id = `photo-${crypto.randomUUID()}`;
          await putPhoto(id, dataUrl);
          if (!photoSession.markAdded([id])) return;
          newIds.push(id);
          newUrls.push(dataUrl);
        } catch (err) {
          showToast(photoErrorMessage(err));
          break;
        }
      }
      if (!newIds.length) return;
      setPhotoCache((c) => ({ ...c, ...Object.fromEntries(newIds.map((id, i) => [id, newUrls[i]])) }));
      if (replace) {
        photoSession.markRemoved(currentPhotos[photoIdx]);
        setDraft((d) => ({ ...d, photos: d.photos.map((p, i) => (i === photoIdx ? newIds[0] : p)) }));
      } else {
        setDraft((d) => ({ ...d, photos: [...d.photos, ...newIds] }));
        setPhotoIdx(currentPhotos.length);
      }
    } finally {
      processingRef.current = false;
      setProcessing(false);
    }
  }

  async function handlePhotoRemove() {
    if (processingRef.current || !draft) return;
    const confirmed = await getPlatform().confirm({
      title: '사진을 삭제할까요?',
      message: '이 사진을 기록에서 삭제해요.',
      confirmLabel: '삭제',
      cancelLabel: '취소',
      danger: true,
    });
    if (!confirmed) return;
    photoSession.markRemoved(draft.photos[photoIdx]);
    setDraft((d) => ({ ...d, photos: d.photos.filter((_, i) => i !== photoIdx) }));
    setPhotoIdx((i) => Math.max(0, i - 1));
    setMenuOpen(false);
  }

  const photoUrls = (draft?.photos ?? []).map((id) => photoCache[id]);

  return {
    photoUrls,
    photoIdx,
    setPhotoIdx,
    menuOpen,
    setMenuOpen,
    processing,
    processingRef,
    cameraRef,
    galleryRef,
    replaceRef,
    loadExistingPhotos,
    processFiles,
    handlePhotoRemove,
    photoSession,
  };
}

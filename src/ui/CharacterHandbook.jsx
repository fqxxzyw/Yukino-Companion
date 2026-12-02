import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  LoaderCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {ContactAvatar} from './ContactsSidebar.jsx';
import {friendlyError} from './errors.mjs';
import './character-handbook.css';

const FLIP_DURATION_MS = 560;

function PageFace({slot, character, models, hasConversation, busyAction, onCurate, onOpenPhotoForm, onDeletePage, onZoomPhoto}) {
  if (!slot) {
    return (
      <div className="hb-page-inner hb-page-resting" aria-hidden="true">
        <div className="hb-watermark-ornament">✦</div>
        <p className="hb-resting-note">待续之页 · 留给往后的重要时刻</p>
      </div>
    );
  }

  if (slot.kind === 'cover') {
    const charName = character?.name || '角色';
    return (
      <div className="hb-page-inner hb-page-cover">
        <div className="hb-cover-badge">CHARACTER JOURNAL</div>
        <div className="hb-cover-avatar">
          <ContactAvatar character={character} models={models} />
        </div>
        <h3 className="hb-cover-title">{charName}的手账</h3>
        <p className="hb-cover-subtitle">
          由 {charName} 亲自挑选并执笔的实体书页。记录生日、重要节点、约定，以及对话中分享或生成的图片插页，忠实源自真实发生过的对话。
        </p>
        <div className="hb-cover-stats">
          <div>
            <strong>{String(slot.totalPages).padStart(2, '0')}</strong>
            <span>已收录书页</span>
          </div>
          <i aria-hidden="true" />
          <div>
            <strong>{String(slot.photoPages).padStart(2, '0')}</strong>
            <span>光影插页</span>
          </div>
        </div>
        <div className="hb-cover-actions">
          <button
            type="button"
            className="hb-btn hb-btn-primary"
            disabled={Boolean(busyAction) || !hasConversation}
            title={hasConversation ? '让角色从当前真实对话中挑选重要内容写入书页' : '先和角色进行一段真实对话吧'}
            onClick={onCurate}
          >
            {busyAction === 'curate' ? <LoaderCircle size={15} className="hb-spin" /> : <Sparkles size={15} />}
            <span>{busyAction === 'curate' ? '正在执笔整理…' : '整理当前对话入册'}</span>
          </button>
          <button
            type="button"
            className="hb-btn hb-btn-secondary"
            disabled={Boolean(busyAction)}
            onClick={onOpenPhotoForm}
          >
            <ImagePlus size={15} />
            <span>贴入图片插页</span>
          </button>
        </div>
      </div>
    );
  }

  if (slot.kind === 'empty') {
    const charName = character?.name || '角色';
    return (
      <div className="hb-page-inner hb-page-empty">
        <span className="hb-folio">P. 01</span>
        <div className="hb-empty-body">
          <h4>第一页尚待落笔</h4>
          <p>
            当你在 API 对话中聊起生日、重要里程碑或难忘瞬间，或在对话中附上照片与生成的图片时，
            {charName}会自动将那一刻挑出来排版并写进这里。
          </p>
          <p className="hb-empty-sub">
            也可以点击左侧「整理当前对话入册」，或直接贴入本地照片 / 生成图片请{charName}亲笔题写插页。
          </p>
        </div>
      </div>
    );
  }

  const {page, pageNumber} = slot;
  const charName = character?.name || '角色';
  const tiltClass = pageNumber % 2 === 1 ? 'tilt-left' : 'tilt-right';
  const layoutClass = `layout-${page.layout || (page.photoDataUrl ? 'photo-top' : 'letter')}`;
  const accentClass = `accent-${page.accentColor || 'ice'}`;
  return (
    <article className={`hb-page-inner hb-page-entry ${layoutClass} ${accentClass}`}>
      <header className="hb-entry-header">
        <span className="hb-tag">{page.tag || '日常拾遗'}</span>
        <time className="hb-date">{page.dateLabel || ''}</time>
        <span className="hb-folio">P. {String(pageNumber).padStart(2, '0')}</span>
      </header>

      <h4 className="hb-entry-title">{page.title || '拾遗一则'}</h4>

      <div className="hb-entry-body">
        {page.photoDataUrl && (
          <figure className={`hb-photo-frame ${tiltClass}`}>
            <span className="hb-photo-tape tape-tl" aria-hidden="true" />
            <span className="hb-photo-tape tape-br" aria-hidden="true" />
            <button
              type="button"
              className="hb-photo-zoom"
              title="点击放大查看原图"
              onClick={() => onZoomPhoto?.(page)}
            >
              <img src={page.photoDataUrl} alt={page.photoCaption || page.title || '手账纪念插页图片'} />
            </button>
            {page.photoCaption && <figcaption className="hb-photo-caption">{page.photoCaption}</figcaption>}
          </figure>
        )}

        <div className="hb-monologue">
          <p>{page.monologue}</p>
          <footer className="hb-signature">—— {charName}</footer>
        </div>
      </div>

      {(page.quoteUser || page.quoteAssistant) && (
        <section className="hb-quote-box" aria-label="真实对话摘录">
          <span className="hb-quote-label">真实对话摘录</span>
          {page.quoteUser && (
            <p className="hb-quote-line user">
              <b>你：</b>
              <span>{page.quoteUser}</span>
            </p>
          )}
          {page.quoteAssistant && (
            <p className="hb-quote-line assistant">
              <b>{charName}：</b>
              <span>{page.quoteAssistant}</span>
            </p>
          )}
        </section>
      )}

      {onDeletePage && (
        <div className="hb-entry-footer">
          <button
            type="button"
            className="hb-delete-btn"
            title="撕下并移除这一页"
            aria-label={`删除书页：${page.title}`}
            onClick={() => onDeletePage(page)}
          >
            <Trash2 size={13} />
            <span>移除此页</span>
          </button>
        </div>
      )}
    </article>
  );
}

export default function CharacterHandbook({
  api,
  character,
  models = [],
  activeConversationId = '',
  hasConversation = false,
  reducedMotion = false,
  onClose,
  onChanged,
}) {
  const [pages, setPages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [singlePageMode, setSinglePageMode] = useState(() => typeof window !== 'undefined' && window.innerWidth < 820);
  const [flipState, setFlipState] = useState(null); // { direction: 'next' | 'prev', targetIndex: number }
  const [photoFormOpen, setPhotoFormOpen] = useState(false);
  const [pickedPhoto, setPickedPhoto] = useState(null);
  const [photoNote, setPhotoNote] = useState('');
  const [zoomedPhoto, setZoomedPhoto] = useState(null);

  const flipTimerRef = useRef(null);
  const dragStartRef = useRef(null);
  const fileInputRef = useRef(null);

  const loadBook = useCallback(async (jumpToLatest = false) => {
    if (!character?.id) return;
    setLoading(true);
    setError('');
    try {
      if (api?.handbookGet) {
        const result = await api.handbookGet(character.id);
        const list = Array.isArray(result?.pages) ? result.pages : [];
        setPages(list);
        if (jumpToLatest && list.length > 0) {
          const slotsCount = 1 + list.length;
          const nextIdx = singlePageMode ? slotsCount - 1 : Math.floor((slotsCount - 1) / 2);
          setSpreadIndex(Math.max(0, nextIdx));
        }
      } else {
        setPages([]);
      }
    } catch (err) {
      setError(friendlyError(err, '无法读取角色手账。'));
    } finally {
      setLoading(false);
    }
  }, [api, character?.id, singlePageMode]);

  useEffect(() => {
    void loadBook(false);
  }, [loadBook]);

  useEffect(() => {
    if (!api?.onHandbookUpdated) return;
    return api.onHandbookUpdated(payload => {
      if (payload?.characterId === character?.id) {
        void loadBook(true);
      }
    });
  }, [api, character?.id, loadBook]);

  useEffect(() => {
    const onResize = () => {
      const compact = window.innerWidth < 820;
      setSinglePageMode(prev => {
        if (prev === compact) return prev;
        setSpreadIndex(0);
        return compact;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => () => clearTimeout(flipTimerRef.current), []);

  const slots = useMemo(() => {
    const photoPages = pages.filter(p => Boolean(p.photoDataUrl || p.photo)).length;
    const coverSlot = {kind: 'cover', totalPages: pages.length, photoPages};
    if (!pages.length) {
      return [coverSlot, {kind: 'empty'}];
    }
    const entrySlots = pages.map((page, idx) => ({
      kind: 'entry',
      page,
      pageNumber: idx + 1,
    }));
    const list = [coverSlot, ...entrySlots];
    if (!singlePageMode && list.length % 2 === 1) {
      list.push(null);
    }
    return list;
  }, [pages, singlePageMode]);

  const maxIndex = singlePageMode
    ? Math.max(0, slots.length - 1)
    : Math.max(0, Math.ceil(slots.length / 2) - 1);

  const safeIndex = Math.min(spreadIndex, maxIndex);

  const turnTo = useCallback((targetIdx) => {
    const clamped = Math.max(0, Math.min(maxIndex, targetIdx));
    if (clamped === safeIndex || flipState) return;
    if (reducedMotion || singlePageMode) {
      setSpreadIndex(clamped);
      return;
    }
    const direction = clamped > safeIndex ? 'next' : 'prev';
    setFlipState({direction, targetIndex: clamped});
    clearTimeout(flipTimerRef.current);
    flipTimerRef.current = setTimeout(() => {
      setSpreadIndex(clamped);
      setFlipState(null);
    }, FLIP_DURATION_MS);
  }, [maxIndex, safeIndex, flipState, reducedMotion, singlePageMode]);

  useEffect(() => {
    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        if (zoomedPhoto) setZoomedPhoto(null);
        else if (photoFormOpen) setPhotoFormOpen(false);
        else onClose?.();
      } else if (!photoFormOpen && !zoomedPhoto && event.key === 'ArrowRight') {
        event.preventDefault();
        turnTo(safeIndex + 1);
      } else if (!photoFormOpen && !zoomedPhoto && event.key === 'ArrowLeft') {
        event.preventDefault();
        turnTo(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, photoFormOpen, safeIndex, turnTo, zoomedPhoto]);

  async function handleCurate() {
    if (!api?.handbookCurate || busyAction) return;
    setBusyAction('curate');
    setError('');
    setFeedback('');
    try {
      const res = await api.handbookCurate({
        characterId: character.id,
        conversationId: activeConversationId,
      });
      setFeedback(res?.message || '已整理对话入册。');
      await loadBook(Boolean(res?.added?.length));
      onChanged?.();
    } catch (err) {
      setError(friendlyError(err, '整理对话失败，请检查对话 API 配置。'));
    } finally {
      setBusyAction('');
    }
  }

  async function handlePickPhotoFile() {
    setError('');
    if (api?.handbookPickPhoto) {
      try {
        const picked = await api.handbookPickPhoto();
        if (picked?.dataUrl) setPickedPhoto(picked.dataUrl);
      } catch (err) {
        setError(friendlyError(err, '读取照片失败。'));
      }
      return;
    }
    fileInputRef.current?.click();
  }

  function handleBrowserFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('照片大小需在 5 MB 以内。');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPickedPhoto(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmitPhotoInsert(event) {
    event.preventDefault();
    if (!pickedPhoto || !api?.handbookAddPhoto || busyAction) return;
    setBusyAction('photo');
    setError('');
    setFeedback('');
    try {
      await api.handbookAddPhoto({
        characterId: character.id,
        dataUrl: pickedPhoto,
        note: photoNote,
        conversationId: activeConversationId,
      });
      setPhotoFormOpen(false);
      setPickedPhoto(null);
      setPhotoNote('');
      setFeedback(`已将照片贴入手账，并由${character?.name || '角色'}亲笔题写插页。`);
      await loadBook(true);
      onChanged?.();
    } catch (err) {
      setError(friendlyError(err, '贴入照片插页失败。'));
    } finally {
      setBusyAction('');
    }
  }

  async function handleDeletePage(page) {
    if (!api?.handbookDeletePage || !page?.id || busyAction) return;
    setBusyAction('delete');
    setError('');
    try {
      await api.handbookDeletePage({characterId: character.id, pageId: page.id});
      await loadBook(false);
      onChanged?.();
    } catch (err) {
      setError(friendlyError(err, '移除书页失败。'));
    } finally {
      setBusyAction('');
    }
  }

  const leftSlot = singlePageMode ? slots[safeIndex] : slots[safeIndex * 2];
  const rightSlot = singlePageMode ? null : slots[safeIndex * 2 + 1];

  // Determine the 4 surfaces during a 3D two-page spread flip:
  // Next flip: staticLeft = current left, staticRight = target right, flipperFront = current right, flipperBack = target left
  // Prev flip: staticLeft = target left, staticRight = current right, flipperFront = target right, flipperBack = current left
  let baseLeft = leftSlot;
  let baseRight = rightSlot;
  let flipFront = null;
  let flipBack = null;
  if (flipState && !singlePageMode) {
    const targetLeft = slots[flipState.targetIndex * 2];
    const targetRight = slots[flipState.targetIndex * 2 + 1];
    if (flipState.direction === 'next') {
      baseLeft = leftSlot;
      baseRight = targetRight;
      flipFront = rightSlot;
      flipBack = targetLeft;
    } else {
      baseLeft = targetLeft;
      baseRight = rightSlot;
      flipFront = targetRight;
      flipBack = leftSlot;
    }
  }

  const sharedFaceProps = {
    character,
    models,
    hasConversation,
    busyAction,
    onCurate: handleCurate,
    onOpenPhotoForm: () => {
      setError('');
      setPhotoFormOpen(true);
    },
    onDeletePage: handleDeletePage,
    onZoomPhoto: setZoomedPhoto,
  };

  return (
    <div
      className="modal-backdrop hb-backdrop"
      onPointerDown={e => {
        if (e.target === e.currentTarget && !busyAction) onClose?.();
      }}
    >
      <section
        className="hb-shell"
        role="dialog"
        aria-modal="true"
        aria-label={`${character?.name || '角色'}的专属手账`}
      >
        <header className="hb-topbar">
          <div className="hb-topbar-title">
            <BookOpen size={17} />
            <strong>{character?.name || '角色'}的专属手账</strong>
            <span className="hb-topbar-count">{pages.length} 页珍藏</span>
          </div>
          <div className="hb-topbar-actions">
            <button
              type="button"
              className="hb-top-chip"
              disabled={Boolean(busyAction) || !hasConversation}
              onClick={handleCurate}
            >
              {busyAction === 'curate' ? <LoaderCircle size={14} className="hb-spin" /> : <Sparkles size={14} />}
              <span>整理对话</span>
            </button>
            <button
              type="button"
              className="hb-top-chip"
              disabled={Boolean(busyAction)}
              onClick={() => {
                setError('');
                setPhotoFormOpen(true);
              }}
            >
              <ImagePlus size={14} />
              <span>照片插页</span>
            </button>
            <button type="button" className="icon hb-close" aria-label="合上手账" title="合上手账 (Esc)" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </header>

        {(error || feedback) && (
          <div className={`hb-banner ${error ? 'is-error' : 'is-ok'}`} role={error ? 'alert' : 'status'}>
            <span>{error || feedback}</span>
            <button type="button" aria-label="关闭提示" onClick={() => { setError(''); setFeedback(''); }}>
              <X size={13} />
            </button>
          </div>
        )}

        <div
          className={`hb-stage ${singlePageMode ? 'is-single' : 'is-spread'}`}
          onPointerDown={e => {
            if (e.target.closest('button,input,textarea,figure')) return;
            dragStartRef.current = {x: e.clientX, y: e.clientY};
          }}
          onPointerUp={e => {
            const start = dragStartRef.current;
            dragStartRef.current = null;
            if (!start) return;
            const dx = e.clientX - start.x;
            const dy = e.clientY - start.y;
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
              if (dx < 0) turnTo(safeIndex + 1);
              else turnTo(safeIndex - 1);
            }
          }}
        >
          <button
            type="button"
            className="hb-nav-paddle prev"
            disabled={safeIndex <= 0 || Boolean(flipState)}
            aria-label="向前翻页"
            title="上一页 (←)"
            onClick={() => turnTo(safeIndex - 1)}
          >
            <ChevronLeft size={20} />
          </button>

          <div className="hb-book-cover">
            <span className="hb-ribbon" aria-hidden="true" />
            {loading ? (
              <div className="hb-loading">
                <LoaderCircle size={22} className="hb-spin" />
                <span>正在翻开书页…</span>
              </div>
            ) : singlePageMode ? (
              <div className="hb-single-sheet">
                <PageFace slot={leftSlot} {...sharedFaceProps} />
              </div>
            ) : (
              <div className="hb-spread">
                <div className="hb-leaf hb-leaf-left">
                  <PageFace slot={baseLeft} {...sharedFaceProps} />
                </div>
                <div className="hb-spine" aria-hidden="true" />
                <div className="hb-leaf hb-leaf-right">
                  <PageFace slot={baseRight} {...sharedFaceProps} />
                  {safeIndex < maxIndex && !flipState && (
                    <button
                      type="button"
                      className="hb-corner-curl"
                      aria-label="翻到下一页"
                      title="点击书角翻页"
                      onClick={() => turnTo(safeIndex + 1)}
                    />
                  )}
                </div>

                {flipState && (
                  <div
                    className={`hb-flip-sheet dir-${flipState.direction}`}
                    aria-hidden="true"
                  >
                    <div className="hb-flip-face hb-flip-front">
                      <PageFace slot={flipFront} {...sharedFaceProps} onDeletePage={null} />
                    </div>
                    <div className="hb-flip-face hb-flip-back">
                      <PageFace slot={flipBack} {...sharedFaceProps} onDeletePage={null} />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            className="hb-nav-paddle next"
            disabled={safeIndex >= maxIndex || Boolean(flipState)}
            aria-label="向后翻页"
            title="下一页 (→)"
            onClick={() => turnTo(safeIndex + 1)}
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <footer className="hb-footer">
          <span className="hb-hint">支持方向键 ← / →、左右滑动书页或点击书角翻阅</span>
          <div className="hb-dots" role="tablist" aria-label="书页跳转">
            {Array.from({length: maxIndex + 1}, (_, idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={idx === safeIndex}
                aria-label={idx === 0 ? '扉页与首页' : `第 ${idx + 1} 跨页`}
                className={`hb-dot ${idx === safeIndex ? 'active' : ''}`}
                onClick={() => turnTo(idx)}
              />
            ))}
          </div>
          <span className="hb-spread-indicator">
            {safeIndex + 1} / {maxIndex + 1}
          </span>
        </footer>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          hidden
          onChange={handleBrowserFileChange}
        />

        {photoFormOpen && (
          <div className="hb-submodal-backdrop" onPointerDown={e => { if (e.target === e.currentTarget && !busyAction) setPhotoFormOpen(false); }}>
            <form className="hb-photo-dialog" onSubmit={handleSubmitPhotoInsert}>
              <header>
                <strong>贴入纪念照片 · 请{character?.name || '她'}题写插页</strong>
                <button type="button" className="icon" disabled={Boolean(busyAction)} onClick={() => setPhotoFormOpen(false)}>
                  <X size={16} />
                </button>
              </header>
              <p className="hb-photo-desc">
                选择你生成或保存的照片，{character?.name || '角色'}会将照片贴在实体书页上，并以第一人称视角写下当时的感想。
              </p>
              <div className="hb-photo-picker-box">
                {pickedPhoto ? (
                  <div className="hb-picked-preview">
                    <img src={pickedPhoto} alt="待贴入的照片预览" />
                    <button type="button" className="hb-btn hb-btn-secondary" disabled={Boolean(busyAction)} onClick={handlePickPhotoFile}>
                      更换照片
                    </button>
                  </div>
                ) : (
                  <button type="button" className="hb-pick-trigger" onClick={handlePickPhotoFile}>
                    <ImagePlus size={22} />
                    <span>选择 PNG / JPG / WebP 照片（≤ 5 MB）</span>
                  </button>
                )}
              </div>
              <label className="hb-photo-note-field">
                <span>告诉{character?.name || '她'}这张照片的故事（可选）</span>
                <textarea
                  rows={3}
                  maxLength={300}
                  placeholder="例如：今天过生日拍下的蛋糕 / 刚才生成的海边合影…"
                  value={photoNote}
                  disabled={Boolean(busyAction)}
                  onChange={e => setPhotoNote(e.target.value)}
                />
              </label>
              <div className="hb-photo-dialog-actions">
                <button type="button" className="hb-btn hb-btn-secondary" disabled={Boolean(busyAction)} onClick={() => setPhotoFormOpen(false)}>
                  取消
                </button>
                <button type="submit" className="hb-btn hb-btn-primary" disabled={!pickedPhoto || Boolean(busyAction)}>
                  {busyAction === 'photo' ? <LoaderCircle size={15} className="hb-spin" /> : <Sparkles size={15} />}
                  <span>{busyAction === 'photo' ? '正在题写插页…' : '贴入书页并题字'}</span>
                </button>
              </div>
            </form>
          </div>
        )}

        {zoomedPhoto && (
          <div className="hb-submodal-backdrop" onClick={() => setZoomedPhoto(null)}>
            <figure className="hb-zoomed-figure" onClick={e => e.stopPropagation()}>
              <img src={zoomedPhoto.photoDataUrl} alt={zoomedPhoto.title || '照片原图'} />
              <figcaption>
                <strong>{zoomedPhoto.title}</strong>
                <span>{zoomedPhoto.dateLabel}</span>
              </figcaption>
              <button type="button" className="icon hb-zoom-close" aria-label="关闭大图" onClick={() => setZoomedPhoto(null)}>
                <X size={18} />
              </button>
            </figure>
          </div>
        )}
      </section>
    </div>
  );
}

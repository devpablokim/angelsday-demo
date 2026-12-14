import { formatDateTime } from '@shared/dates';
import * as ops from '@shared/ops';
import type { Booking, UploadedFile } from '@shared/types';
import { useRef, useState } from 'react';
import { useStore } from '../data/hooks';
import { Icon, type IconName } from './Icon';
import { useToast } from './ui';

const MB = 1024 * 1024;
export const UPLOAD_ACCEPT = 'image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.hwp,.hwpx,.txt,.csv,.zip';

export function fmtSize(n: number): string {
  if (n >= MB) return `${(n / MB).toFixed(n >= 100 * MB ? 0 : 1)}MB`;
  return `${Math.max(1, Math.round(n / 1024))}KB`;
}

function fileIcon(u: Pick<UploadedFile, 'type' | 'name'>): IconName {
  if (u.type.startsWith('image/')) return 'image';
  if (u.type.startsWith('video/')) return 'video';
  if (u.type.startsWith('audio/')) return 'play';
  if (/\.(xlsx?|csv)$/i.test(u.name)) return 'grid';
  return 'doc';
}

/** 너무 큰 파일 — 영상 500MB, 그 밖에 30MB */
function tooBig(f: File): boolean {
  return f.type.startsWith('video/') ? f.size >= 500 * MB : f.size >= 30 * MB;
}

/**
 * 자료 올리기 — 여러 파일을 하나씩 올리고, 올릴 때마다 예약에 기록합니다.
 * 고객은 체크리스트 ‘준비’ 항목과 연결할 수 있고, 연결하면 그 항목이 완료로 표시돼요.
 */
export function UploadBox({ booking: b, actor, hint }: { booking: Booking; actor: 'customer' | 'admin'; hint?: string }) {
  const store = useStore();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [checklistId, setChecklistId] = useState('');
  const [progress, setProgress] = useState<{ name: string; ratio: number; index: number; total: number } | null>(null);
  const [drag, setDrag] = useState(false);
  const open = b.checklist.filter((c) => !c.done && c.kind !== 'confirm');

  async function upload(list: FileList | File[]) {
    const files = [...list];
    if (!files.length || progress) return;
    const big = files.filter(tooBig);
    if (big.length) toast(`${big.map((f) => f.name).join(', ')} — 파일이 너무 커요 (영상 500MB · 그 밖에 30MB까지)`, 'error');
    const ok = files.filter((f) => !tooBig(f));
    let cur = b;
    let done = 0;
    for (const [i, f] of ok.entries()) {
      try {
        setProgress({ name: f.name, ratio: 0, index: i + 1, total: ok.length });
        const path = await store.uploadFile(b.id, f, (ratio) => setProgress({ name: f.name, ratio, index: i + 1, total: ok.length }));
        // 체크리스트 연결은 첫 파일에만
        cur = ops.addUpload(cur, { path, name: f.name, size: f.size, type: f.type, note, checklistId: i === 0 ? checklistId || undefined : undefined }, actor);
        await store.saveBooking(cur);
        done++;
      } catch (e) {
        toast(`${f.name} — ${e instanceof Error ? e.message : '올리지 못했어요'}`, 'error');
      }
    }
    setProgress(null);
    if (input.current) input.current.value = '';
    if (done) {
      toast(actor === 'customer' ? `자료 ${done}개를 보냈어요. 담당자에게 바로 알려 드려요.` : `자료 ${done}개를 올렸어요.`);
      setNote('');
      setChecklistId('');
    }
  }

  return (
    <div className="stack gap-12">
      <div
        className={`upload-drop ${drag ? 'is-drag' : ''} ${progress ? 'is-busy' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          void upload(e.dataTransfer.files);
        }}
      >
        {progress ? (
          <div className="stack gap-8 grow" aria-live="polite">
            <span className="body-sm text-ink">
              올리는 중 {progress.total > 1 ? `(${progress.index}/${progress.total}) ` : ''}· {progress.name}
            </span>
            <div className="progress">
              <div className="progress__bar" style={{ width: `${Math.round(progress.ratio * 100)}%` }} />
            </div>
          </div>
        ) : (
          <>
            <Icon name="plus" size={20} className="text-gold" />
            <div className="grow">
              <div className="body-sm text-ink">파일을 끌어 놓거나 골라 주세요</div>
              <div className="caption">{hint ?? '사진 · 영상 · 음악 · PDF · 한글 · 엑셀 · 워드 (영상 500MB · 그 밖에 30MB까지)'}</div>
            </div>
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => input.current?.click()}>
              파일 고르기
            </button>
          </>
        )}
        <input ref={input} type="file" multiple accept={UPLOAD_ACCEPT} hidden onChange={(e) => e.target.files && void upload(e.target.files)} />
      </div>
      <div className="form-grid form-grid--2">
        <label className="field">
          <span className="field__label">설명 (선택)</span>
          <input className="input" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder={actor === 'customer' ? '예) 식전 영상 최종본이에요' : '예) 홀 좌석 배치도'} />
        </label>
        {actor === 'customer' && open.length > 0 && (
          <label className="field">
            <span className="field__label">체크리스트 항목 (선택)</span>
            <select className="select" value={checklistId} onChange={(e) => setChecklistId(e.target.value)}>
              <option value="">연결하지 않음</option>
              {open.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
}

/** 올린 자료 목록 — 누르면 새 창에서 열립니다. 관리자는 지울 수 있어요. */
export function UploadList({ booking: b, onRemove, showRemoved }: { booking: Booking; onRemove?: (u: UploadedFile) => void; showRemoved?: boolean }) {
  const store = useStore();
  const toast = useToast();
  const list = [...(b.uploads ?? [])].filter((u) => showRemoved || !u.removedAt).reverse();
  if (!list.length) return null;

  async function openFile(u: UploadedFile) {
    // 팝업 차단을 피하려고 창을 먼저 열고 주소를 채웁니다
    const w = window.open('', '_blank');
    try {
      const url = await store.fileUrl(u.path);
      if (w) w.location.href = url;
      else window.location.href = url;
    } catch (e) {
      w?.close();
      toast(e instanceof Error ? e.message : '파일을 열지 못했어요.', 'error');
    }
  }

  return (
    <ul className="upload-list">
      {list.map((u) => {
        const item = u.checklistId ? b.checklist.find((c) => c.id === u.checklistId) : undefined;
        return (
          <li key={u.id} className={`upload-list__item ${u.removedAt ? 'is-removed' : ''}`}>
            <span className="upload-list__icon">
              <Icon name={fileIcon(u)} size={18} />
            </span>
            <div className="grow" style={{ minWidth: 0 }}>
              {u.removedAt ? (
                <span className="upload-list__name">{u.name}</span>
              ) : (
                <button type="button" className="upload-list__name upload-list__link" onClick={() => void openFile(u)}>
                  {u.name}
                </button>
              )}
              <div className="caption">
                {fmtSize(u.size)} · {formatDateTime(u.at)} · {u.by === 'customer' ? '고객님' : '엔젤스데이'}
                {u.removedAt && ' · 삭제됨'}
              </div>
              {(u.note || item) && (
                <div className="caption text-ink">
                  {item && <span className="badge badge--outline upload-list__check">{item.title}</span>}
                  {u.note}
                </div>
              )}
            </div>
            {!u.removedAt && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => void openFile(u)} aria-label={`${u.name} 열기`}>
                <Icon name="download" size={16} />
              </button>
            )}
            {onRemove && !u.removedAt && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => onRemove(u)} aria-label={`${u.name} 지우기`}>
                <Icon name="trash" size={16} />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

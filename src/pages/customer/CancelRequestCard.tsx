import { formatDateTime } from '@shared/dates';
import * as ops from '@shared/ops';
import type { Booking } from '@shared/types';
import { useState } from 'react';
import { Icon } from '../../components/Icon';
import { Sheet, useToast } from '../../components/ui';
import { useStore, useToday } from '../../data/hooks';
import { contactPhone } from '../../data/store';

const REASONS = ['일정이 바뀌었어요', '다른 곳에서 진행하기로 했어요', '행사를 하지 않기로 했어요', '인원 · 예산이 맞지 않아요'];

/**
 * 고객 ‘취소 요청’ — 고객은 직접 취소할 수 없고 요청만 남깁니다.
 * 요청이 들어오면 담당자에게 알림이 가고, 관리자에서 계약 취소(위약금 · 환불)나 답변으로 처리합니다.
 */
export function CancelRequestCard({ booking: b }: { booking: Booking }) {
  const store = useStore();
  const toast = useToast();
  const today = useToday();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState('');
  const [detail, setDetail] = useState('');
  const [busy, setBusy] = useState(false);

  if (b.cancelledAt || b.date < today) return null;
  const pending = ops.openCancelRequest(b);
  const last = [...(b.cancelRequests ?? [])].reverse().find((r) => r.status !== 'open');
  const reason = [pick, detail.trim()].filter(Boolean).join(' — ');

  async function submit() {
    if (!reason) return toast('취소하시려는 이유를 골라 주세요.', 'error');
    setBusy(true);
    try {
      await store.saveBooking(ops.requestCancel(b, reason));
      toast('취소 요청을 보냈어요. 담당자가 확인 후 연락드릴게요.');
      setOpen(false);
      setPick('');
      setDetail('');
    } catch (e) {
      toast(e instanceof Error ? e.message : '요청을 보내지 못했어요. 잠시 후 다시 시도해 주세요.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card cancel-card">
      {pending ? (
        <>
          <div className="row gap-8">
            <span className="badge badge--gold">취소 요청 접수</span>
            <span className="caption">{formatDateTime(pending.at)}</span>
          </div>
          <p className="body-sm text-ink mt-12">{pending.reason}</p>
          <p className="caption mt-8">담당자가 계약서의 취소 · 환불 규정을 확인한 뒤 연락드릴게요. 급하시면 {contactPhone(b.eventType)}로 전화 주세요.</p>
        </>
      ) : (
        <>
          <h3 className="title-sm">일정을 취소하셔야 하나요?</h3>
          <p className="caption mt-8">취소는 담당자와 상담 후 진행돼요. 요청을 남기시면 담당 플래너가 연락드려요.</p>
          {last && (
            <div className="cancel-card__last mt-12">
              <span className="caption">
                지난 요청 · {formatDateTime(last.at)} · {last.status === 'done' ? '처리 완료' : '상담 후 진행'}
              </span>
              {last.reply && <p className="body-sm text-ink mt-8">{last.reply}</p>}
            </div>
          )}
          <button className="btn btn--secondary btn--sm btn--block mt-16" onClick={() => setOpen(true)}>
            <Icon name="close" size={16} /> 취소 요청하기
          </button>
        </>
      )}

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="취소 요청"
        footer={
          <button className="btn btn--primary btn--block" disabled={busy || !reason} onClick={() => void submit()}>
            {busy ? '보내는 중…' : '취소 요청 보내기'}
          </button>
        }
      >
        <p className="body-sm">요청만으로 바로 취소되지는 않아요. 담당자가 확인 후 연락드리고, 계약서의 취소 · 환불 규정에 따라 처리해 드려요.</p>
        <div className="field mt-16">
          <span className="field__label">취소하시려는 이유</span>
          <div className="row wrap gap-8" role="radiogroup" aria-label="취소 이유">
            {REASONS.map((r) => (
              <button key={r} type="button" role="radio" aria-checked={pick === r} className={`chip chip--sm ${pick === r ? 'chip--active' : ''}`} onClick={() => setPick(pick === r ? '' : r)}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <label className="field mt-16">
          <span className="field__label">더 남기실 말씀 (선택)</span>
          <textarea className="textarea" rows={3} maxLength={500} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder="예) 날짜를 3월로 옮길 수 있는지도 상담받고 싶어요." />
        </label>
      </Sheet>
    </section>
  );
}

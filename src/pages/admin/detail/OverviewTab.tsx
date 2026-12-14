import { activeCancellation } from '@shared/contract';
import { formatDateTime, won } from '@shared/dates';
import { RELATION_OTHER } from '@shared/relations';
import { vendorsForBooking } from '@shared/vendors';
import { calendarName, eventConfig } from '@shared/eventTypes';
import * as ops from '@shared/ops';
import { calcQuote, expectedRevenue, paidAmount } from '@shared/quote';
import { computeStep, depositPaid, nextAction, STEPS, subState, type SubState } from '@shared/steps';
import type { Booking, HallId, PaymentMethod } from '@shared/types';
import { HALLS } from '@shared/venue';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../../components/Icon';
import { RelationPicker } from '../../../components/RelationPicker';
import { Counter, Sheet } from '../../../components/ui';
import { useAdmin, useAdminDoc, useBookings, useCatalog, useToday } from '../../../data/hooks';
import { useSaveBooking } from '../adminUtils';
import { CancelContractSheet, RestoreContractSheet } from './ContractCancel';

const SUB_LABEL: Record<SubState, string> = {
  req_draft: '필요사항 작성 중',
  quote_waiting: '견적 작성 대기 (관리자 차례)',
  quote_ready: '견적 발송됨 · 고객 입금 대기',
  transfer_pending: '입금 알림 · 입금 확인 필요 (관리자 차례)',
  adjusting: '조정 요청 검토 필요',
  paid: '결제 완료 · 준비 시작 전',
  preparing: '준비 진행 중',
  eventday: '오늘 행사',
  after_unpaid: '행사 종료 · 잔금 미결제',
  photos_waiting: '잔금 완료 · 사진 공개 대기',
  photos: '사진 공개 완료',
};

export function OverviewTab({ booking: b }: { booking: Booking }) {
  const save = useSaveBooking();
  const catalog = useCatalog();
  const today = useToday();
  const cfg = eventConfig(b.eventType);
  const step = computeStep(b, today);
  const sub = subState(b, today);
  const na = nextAction(b, today);
  const rev = expectedRevenue(b, catalog);
  const totals = b.quote ? calcQuote(b.quote) : undefined;
  const paid = paidAmount(b);

  const admin = useAdmin();
  const [form, setForm] = useState(() => toForm(b));
  // 변경 사유 — 변경 내역에 함께 남깁니다 (선택)
  const [changeReason, setChangeReason] = useState('');
  // 다른 예약에 지정된 담당자 목록 — 이름을 고르면 연락처도 채워집니다
  const all = useBookings();
  const managers = useMemo(() => {
    const m = new Map<string, { name: string; phone: string }>();
    for (const x of all ?? []) if (x.manager?.name && !m.has(x.manager.name)) m.set(x.manager.name, x.manager);
    return [...m.values()];
  }, [all]);
  useEffect(() => setForm(toForm(b)), [b]);
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(b));

  const [balanceOpen, setBalanceOpen] = useState(false);
  const [balanceMethod, setBalanceMethod] = useState<PaymentMethod>('onsite');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  // 계약서가 있는 예약은 계약 취소(위약금·환불 기록)와 함께 처리합니다
  const hasContract = !!b.contract?.versions.length;
  const contractCancelled = !!activeCancellation(b);
  const [contractSheet, setContractSheet] = useState<'' | 'cancel' | 'restore'>('');
  // 고객 취소 요청 — 취소 처리 또는 상담 후 진행(답변)
  const cancelReq = ops.openCancelRequest(b);
  const [keepOpen, setKeepOpen] = useState(false);
  const [keepReply, setKeepReply] = useState('');
  const staffName = admin?.name || admin?.email || '관리자';
  function startCancel() {
    if (hasContract && !contractCancelled) setContractSheet('cancel');
    else {
      if (cancelReq && !reason) setReason(`고객 요청 — ${cancelReq.reason}`);
      setCancelOpen(true);
    }
  }

  async function saveInfo() {
    const relation = form.relation.trim() && form.relation !== RELATION_OTHER ? form.relation.trim() : undefined;
    const next: Booking = {
      ...b,
      date: form.date,
      time: form.time,
      hallId: cfg.usesHall ? ((form.hallId || undefined) as HallId | undefined) : undefined,
      location: cfg.usesHall ? b.location : form.location,
      guests: form.guests,
      customer: { name: form.name, phone: form.phone, email: form.email, ...(relation ? { relation } : {}) },
      manager: form.managerName ? { name: form.managerName, phone: form.managerPhone } : undefined,
      adminMemo: form.adminMemo,
      calendarTitle: form.calendarTitle.trim() || undefined,
      requirements: { ...b.requirements, ...(cfg.usesHall && form.hallId ? { hallId: form.hallId } : {}), ...(!cfg.usesHall ? { location: form.location } : {}), guestsAdult: Math.max(1, form.guests - Number(b.requirements.guestsKids ?? 0)) },
    };
    // 예약자 · 인원 · 일시 · 홀 등이 바뀌면 변경 전 → 후와 로그인한 담당자를 변경 내역에 남깁니다
    const recorded = ops.recordChanges(b, next, { by: 'admin', who: admin?.name || admin?.email || '관리자', reason: changeReason });
    const final = recorded === next ? ops.log(next, 'admin', 'edit', '예약 기본 정보 수정 (메모 등)', true) : recorded;
    if (await save(final, '기본 정보를 저장했어요.')) setChangeReason('');
  }

  const depositAmount = totals?.deposit ?? 0;
  const balance = totals ? totals.total - paid : 0;

  return (
    <div className="detail-grid">
      <div className="stack gap-16">
        {cancelReq && !b.cancelledAt && (
          <section className="card cancel-request">
            <div className="row gap-8 wrap">
              <span className="badge badge--error">고객 취소 요청</span>
              <span className="caption">{formatDateTime(cancelReq.at)}</span>
            </div>
            <p className="body-md text-ink mt-12">“{cancelReq.reason}”</p>
            <p className="caption mt-8">고객은 요청만 남겼어요. 통화로 확인한 뒤 취소(계약 취소 · 위약금 · 환불 기록)하거나, 취소하지 않고 진행하면 답변을 남겨 주세요.</p>
            <div className="row gap-8 wrap mt-16">
              <button className="btn btn--danger btn--sm" onClick={startCancel}>
                취소 처리하기
              </button>
              <button className="btn btn--secondary btn--sm" onClick={() => setKeepOpen(true)}>
                취소하지 않고 진행
              </button>
              <a className="btn btn--ghost btn--sm" href={`tel:${b.customer.phone}`}>
                <Icon name="phone" size={14} /> {b.customer.phone}
              </a>
            </div>
          </section>
        )}
        <section className="card card--gold">
          <div className="overline">STATUS</div>
          <div className="title-md mt-8">
            STEP {step} · {STEPS[step - 1].title}
          </div>
          <p className="body-sm">{b.cancelledAt ? `취소됨 · ${formatDateTime(b.cancelledAt)}` : SUB_LABEL[sub]}</p>
          {!b.cancelledAt && (
            <div className="callout callout--neutral mt-16">
              <span className="callout__icon">{na.who === 'angels' ? 'A' : 'C'}</span>
              <div>
                <div className="title-sm">{na.who === 'angels' ? '엔젤스데이 차례' : '고객 차례'} — {na.title}</div>
                <p className="caption">{na.desc}</p>
              </div>
            </div>
          )}
          <dl className="kv mt-16">
            <dt>예상 매출</dt>
            <dd className="price">
              {won(rev.amount)} <span className="caption">{rev.source === 'quote' ? `견적 v${b.quote?.version}` : '추정치'}</span>
            </dd>
            <dt>결제 금액</dt>
            <dd className="price">{won(paid)}</dd>
            {totals && (
              <>
                <dt>남은 금액</dt>
                <dd className="price">{won(Math.max(0, totals.total - paid))}</dd>
              </>
            )}
            <dt>문의 경로</dt>
            <dd>{{ web: '웹 문의', phone: '전화', kakao: '카카오톡', walkin: '방문' }[b.source]}</dd>
            <dt>문의 일시</dt>
            <dd>{formatDateTime(b.createdAt)}</dd>
          </dl>
          {b.inquiryMemo && (
            <div className="mt-16">
              <span className="label">고객 문의 메모</span>
              <p className="body-sm text-ink">{b.inquiryMemo}</p>
            </div>
          )}
        </section>

        <section className="card">
          <div className="title-md">빠른 작업</div>
          <div className="quick-actions mt-16">
            <button
              className="quick-action"
              disabled={!b.quote || depositPaid(b) || !!b.cancelledAt}
              onClick={() => void save(ops.addPayment(b, 'deposit', depositAmount, 'transfer', 'admin', '계좌이체 입금 확인'), '예약금 입금을 확인했어요. 예약이 확정되었어요.')}
            >
              <Icon name="bank" />
              <span className="stack">
                <b>계좌이체 입금 확인</b>
                <span className="caption">{b.quote ? `예약금 ${won(depositAmount)}` : '견적서 발송 후 가능'}</span>
              </span>
            </button>
            <button className="quick-action" disabled={!depositPaid(b) || balance <= 0 || !!b.cancelledAt} onClick={() => setBalanceOpen(true)}>
              <Icon name="card" />
              <span className="stack">
                <b>잔금 결제 등록</b>
                <span className="caption">{depositPaid(b) ? `잔금 ${won(Math.max(0, balance))}` : '예약금 결제 후 가능'}</span>
              </span>
            </button>
            <button className="quick-action" disabled={!depositPaid(b) || !!b.prepStartedAt || !!b.cancelledAt} onClick={() => void save(ops.startPrep(b, 'admin'), '준비 단계를 시작했어요.')}>
              <Icon name="sparkle" />
              <span className="stack">
                <b>준비 단계 시작</b>
                <span className="caption">{b.prepStartedAt ? `시작됨 · ${formatDateTime(b.prepStartedAt)}` : 'STEP 4로 이동'}</span>
              </span>
            </button>
            {b.cancelledAt ? (
              <button
                className="quick-action"
                onClick={() => (contractCancelled ? setContractSheet('restore') : void save(ops.log({ ...b, cancelledAt: undefined }, 'admin', 'cancel', '예약 취소를 철회했어요'), '예약을 복구했어요.'))}
              >
                <Icon name="arrowLeft" />
                <span className="stack">
                  <b>예약 복구</b>
                  <span className="caption">취소를 철회합니다</span>
                </span>
              </button>
            ) : (
              <button className="quick-action quick-action--danger" onClick={startCancel}>
                <Icon name="close" />
                <span className="stack">
                  <b>예약 취소</b>
                  <span className="caption">{hasContract && !contractCancelled ? '계약 취소 · 위약금 · 환불 기록' : '사유를 기록합니다'}</span>
                </span>
              </button>
            )}
          </div>
        </section>

        <VendorCard booking={b} />
      </div>

      <section className="card">
        <div className="card__head">
          <div className="title-md">기본 정보</div>
          <button className="btn btn--primary btn--sm" disabled={!dirty} onClick={() => void saveInfo()}>
            저장
          </button>
        </div>
        <div className="form-grid form-grid--2">
          <label className="field">
            <span className="field__label">행사일</span>
            <input className="input" type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </label>
          <label className="field">
            <span className="field__label">시간</span>
            <input className="input" type="time" value={form.time} onChange={(e) => setForm({ ...form, time: e.target.value })} />
          </label>
          {cfg.usesHall ? (
            <label className="field">
              <span className="field__label">홀</span>
              <select className="select" value={form.hallId} onChange={(e) => setForm({ ...form, hallId: e.target.value })}>
                {HALLS.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} (보증 {h.guaranteed} · 좌석 {h.seats})
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <label className="field">
              <span className="field__label">행사 장소</span>
              <input className="input" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </label>
          )}
          <div className="field">
            <span className="field__label">총 인원</span>
            <Counter value={form.guests} onChange={(n) => setForm({ ...form, guests: n })} min={1} max={1000} label="총 인원" />
          </div>
          <label className="field">
            <span className="field__label">고객 이름</span>
            <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </label>
          <div className="field">
            <span className="field__label">예약하신 분</span>
            <RelationPicker eventType={b.eventType} value={form.relation} onChange={(relation) => setForm({ ...form, relation })} size="sm" />
          </div>
          <label className="field">
            <span className="field__label">연락처</span>
            <input className="input" type="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </label>
          <label className="field">
            <span className="field__label">이메일</span>
            <input className="input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </label>
          <label className="field">
            <span className="field__label">담당 플래너{!b.manager?.name && <span className="badge badge--warning" style={{ marginLeft: 6 }}>미지정</span>}</span>
            <input
              className="input"
              list="manager-names"
              value={form.managerName}
              onChange={(e) => {
                const name = e.target.value;
                const known = managers.find((m) => m.name === name);
                setForm({ ...form, managerName: name, managerPhone: known && !form.managerPhone ? known.phone : form.managerPhone });
              }}
              placeholder="김지은 플래너"
            />
            <datalist id="manager-names">
              {managers.map((m) => (
                <option key={m.name} value={m.name} />
              ))}
            </datalist>
          </label>
          <label className="field">
            <span className="field__label">플래너 연락처</span>
            <input className="input" type="tel" value={form.managerPhone} onChange={(e) => setForm({ ...form, managerPhone: e.target.value })} />
          </label>
        </div>
        {cfg.usesHall && (
          <label className="field mt-16">
            <span className="field__label">캘린더 표시 행사명</span>
            <input className="input" value={form.calendarTitle} onChange={(e) => setForm({ ...form, calendarTitle: e.target.value })} placeholder={calendarName(b.eventType, b.honorees)} />
            <span className="field__hint">대관 가능일 캘린더에 보이는 이름이에요. 비워두면 ‘{calendarName(b.eventType, b.honorees)}’로 표시돼요.</span>
          </label>
        )}
        <label className="field mt-16">
          <span className="field__label">관리자 메모 (고객에게 보이지 않아요)</span>
          <textarea className="textarea" value={form.adminMemo} onChange={(e) => setForm({ ...form, adminMemo: e.target.value })} placeholder="VIP, 특이사항, 정산 메모 등" />
        </label>
        {dirty && (
          <label className="field mt-16">
            <span className="field__label">변경 사유 (변경 내역에 남아요)</span>
            <input className="input" value={changeReason} onChange={(e) => setChangeReason(e.target.value)} placeholder="예) 신부 어머니 전화 — 하객 20명 추가" maxLength={200} />
            <span className="field__hint">저장하면 바뀐 칸의 변경 전 → 후와 담당자({admin?.name || '로그인한 관리자'})가 함께 기록돼요.</span>
          </label>
        )}
        <ChangeLogList booking={b} />
      </section>

      <Sheet
        open={balanceOpen}
        onClose={() => setBalanceOpen(false)}
        title="잔금 결제 등록"
        footer={
          <button
            className="btn btn--primary btn--block"
            onClick={async () => {
              if (await save(ops.addPayment(b, 'balance', Math.max(0, balance), balanceMethod, 'admin', '잔금 결제'), '잔금 결제를 등록했어요.')) setBalanceOpen(false);
            }}
          >
            {won(Math.max(0, balance))} 결제 완료로 등록
          </button>
        }
      >
        <p className="body-sm">잔금이 결제되면 행사 사진을 공개할 수 있어요 (STEP 6).</p>
        <div className="row wrap gap-8 mt-16">
          {(['onsite', 'card', 'transfer', 'kakaopay'] as PaymentMethod[]).map((m) => (
            <button key={m} className="chip chip--sm" aria-pressed={balanceMethod === m} onClick={() => setBalanceMethod(m)}>
              {ops.methodLabel(m)}
            </button>
          ))}
        </div>
      </Sheet>

      <Sheet
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        title="예약 취소"
        footer={
          <button
            className="btn btn--danger btn--block"
            disabled={!reason.trim()}
            onClick={async () => {
              if (await save(ops.cancelBooking(b, reason.trim(), staffName), '예약을 취소 처리했어요.')) {
                setCancelOpen(false);
                setReason('');
              }
            }}
          >
            취소 처리
          </button>
        }
      >
        <p className="body-sm">취소된 예약은 캘린더와 자동 메일에서 제외돼요. 환불이 필요하면 결제 탭에서 별도로 처리해 주세요.</p>
        <label className="field mt-16">
          <span className="field__label">취소 사유</span>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예) 고객 요청 — 일정 변경" />
        </label>
      </Sheet>
      <Sheet
        open={keepOpen}
        onClose={() => setKeepOpen(false)}
        title="취소하지 않고 진행"
        footer={
          <button
            className="btn btn--primary btn--block"
            onClick={async () => {
              if (await save(ops.answerCancelRequest(b, 'declined', keepReply, staffName), '취소 요청에 답변했어요. 행사는 그대로 진행돼요.')) {
                setKeepOpen(false);
                setKeepReply('');
              }
            }}
          >
            답변 남기고 요청 닫기
          </button>
        }
      >
        <p className="body-sm">고객과 상담해 행사를 그대로 진행하기로 했다면 답변을 남겨 주세요. 고객 페이지의 행사 기록에 보여요.</p>
        <label className="field mt-16">
          <span className="field__label">고객에게 보일 답변</span>
          <textarea className="textarea" rows={3} value={keepReply} onChange={(e) => setKeepReply(e.target.value)} placeholder="예) 통화로 날짜를 3월 14일로 옮기기로 했어요. 그대로 진행할게요." />
        </label>
      </Sheet>
      <CancelContractSheet open={contractSheet === 'cancel'} onClose={() => setContractSheet('')} booking={b} />
      <RestoreContractSheet open={contractSheet === 'restore'} onClose={() => setContractSheet('')} booking={b} />
    </div>
  );
}

function toForm(b: Booking) {
  return {
    date: b.date,
    time: b.time,
    hallId: (b.hallId ?? '') as string,
    location: b.location ?? '',
    guests: b.guests,
    name: b.customer.name,
    relation: b.customer.relation ?? '',
    phone: b.customer.phone,
    email: b.customer.email,
    managerName: b.manager?.name ?? '',
    managerPhone: b.manager?.phone ?? '',
    adminMemo: b.adminMemo ?? '',
    calendarTitle: b.calendarTitle ?? '',
  };
}

/** 예약 정보 변경 내역 — 최신이 위 */
function ChangeLogList({ booking: b }: { booking: Booking }) {
  const [all, setAll] = useState(false);
  const list = [...(b.changeLog ?? [])].reverse();
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, 5);
  return (
    <div className="mt-24">
      <span className="label">변경 내역 · {list.length}건</span>
      <ul className="change-log mt-8">
        {shown.map((c) => (
          <li key={c.id} className="change-log__item">
            <div className="change-log__head">
              <span className={`badge ${c.by === 'admin' ? 'badge--outline' : 'badge--gold'}`}>{c.by === 'admin' ? '담당자' : '고객'}</span>
              <b className="text-ink">{c.who}</b>
              <span className="caption">{formatDateTime(c.at)}</span>
            </div>
            <table className="change-log__table">
              <tbody>
                {c.items.map((i) => (
                  <tr key={i.key}>
                    <th>{i.label}</th>
                    <td className="change-log__before">{i.before || '—'}</td>
                    <td className="change-log__arrow" aria-label="에서">
                      →
                    </td>
                    <td className="change-log__after">{i.after || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {c.reason && <p className="caption change-log__reason">사유 · {c.reason}</p>}
          </li>
        ))}
      </ul>
      {list.length > 5 && (
        <button className="btn btn--ghost btn--sm mt-8" onClick={() => setAll(!all)}>
          {all ? '접기' : `이전 내역 ${list.length - 5}건 더 보기`}
        </button>
      )}
    </div>
  );
}

/** 이 행사에 함께하는 협력업체 — 견적 항목으로 자동 연결 + 직접 지정 */
function VendorCard({ booking: b }: { booking: Booking }) {
  const doc = useAdminDoc('vendors');
  const catalog = useCatalog();
  const save = useSaveBooking();
  const list = doc?.list ?? [];
  if (!list.length) return null;
  const linked = vendorsForBooking(b, list, catalog);
  const rest = list.filter((v) => !linked.some((x) => x.vendor.id === v.id && x.manual));
  const setManual = (id: string, on: boolean) => {
    const ids = new Set(b.vendorIds ?? []);
    if (on) ids.add(id);
    else ids.delete(id);
    const v = list.find((x) => x.id === id);
    void save(ops.log({ ...b, vendorIds: [...ids] }, 'admin', 'note', `협력업체 ${on ? '지정' : '지정 해제'} — ${v?.name ?? id}`, true), on ? '협력업체를 지정했어요.' : '지정을 해제했어요.');
  };
  return (
    <section className="card">
      <div className="card__head">
        <div className="title-md">협력업체</div>
        <Link className="caption" to="/admin/vendors">
          업체 관리
        </Link>
      </div>
      {linked.length === 0 ? (
        <p className="caption">연결된 업체가 없어요. 견적에 업체 항목이 들어가면 자동으로 연결돼요.</p>
      ) : (
        <ul className="list">
          {linked.map(({ vendor: v, auto, manual }) => (
            <li key={v.id} className="list-item">
              <div className="list-item__body">
                <div className="body-sm text-ink">
                  <b>{v.name}</b> <span className="caption">· {v.field}</span>
                </div>
                <div className="list-item__meta">
                  {auto && <span className="badge badge--outline">견적 항목 자동</span>} {manual && <span className="badge badge--gold">직접 지정</span>} {v.phone}
                </div>
              </div>
              {manual && (
                <button className="btn btn--ghost btn--sm" onClick={() => setManual(v.id, false)} aria-label={`${v.name} 지정 해제`}>
                  <Icon name="close" size={14} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {rest.length > 0 && (
        <select className="select select--sm mt-12" value="" onChange={(e) => e.target.value && setManual(e.target.value, true)} aria-label="업체 직접 지정">
          <option value="">+ 업체 직접 지정</option>
          {rest.map((v) => (
            <option key={v.id} value={v.id}>
              {v.name} · {v.field}
            </option>
          ))}
        </select>
      )}
    </section>
  );
}

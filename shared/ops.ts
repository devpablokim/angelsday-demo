// 예약(Booking)을 바꾸는 순수 함수 모음. 모든 변경은 타임라인에 기록됩니다.
import { formatDate, todayKST, won } from './dates';
import { defaultRequirements, eventConfig, honoreesFromForm } from './eventTypes';
import { accessCode, bookingToken, receiptNo, uid } from './ids';
import { generatePrep, refreshChecklist } from './prepTemplates';
import { activeCancellation, contractDiff, contractTemplate } from './contract';
import { changeSummary, diffBooking } from './changes';
import { calcQuote } from './quote';
import type {
  Actor,
  AdjustRequest,
  Booking,
  CancelRequest,
  ChangeRecord,
  ChecklistItem,
  Customer,
  ChecklistKind,
  ContractCancellation,
  ContractChange,
  ContractTemplateId,
  ContractVersion,
  EventType,
  HallId,
  Payment,
  PaymentMethod,
  PrepTask,
  Quote,
  Requirements,
  RevisionRequest,
  TaskStatus,
  UploadedFile,
} from './types';
import { hallName } from './venue';

let clock: () => Date = () => new Date();
const nowIso = () => clock().toISOString();

/** 데모 데이터 생성용: 지정한 시각으로 동작을 실행합니다. */
export function at<T>(when: Date, fn: () => T): T {
  const prev = clock;
  clock = () => when;
  try {
    return fn();
  } finally {
    clock = prev;
  }
}

export function log(b: Booking, actor: Actor, type: string, message: string, internal = false): Booking {
  return { ...b, updatedAt: nowIso(), timeline: [...b.timeline, { id: uid('tl'), at: nowIso(), actor, type, message, internal }] };
}

/**
 * 예약 정보 변경 기록 — 바뀐 칸(변경 전 → 후)이 있으면 변경 내역 한 건과 타임라인 한 줄을 남깁니다.
 * who: 관리자는 로그인한 담당자 이름, 고객은 예약자 이름.
 */
export function recordChanges(before: Booking, after: Booking, meta: { by: ChangeRecord['by']; who: string; reason?: string }): Booking {
  const items = diffBooking(before, after);
  if (!items.length) return after;
  const rec: ChangeRecord = { id: uid('chg'), at: nowIso(), by: meta.by, who: meta.who.trim() || (meta.by === 'admin' ? '관리자' : '고객'), items };
  if (meta.reason?.trim()) rec.reason = meta.reason.trim();
  const next = { ...after, changeLog: [...(before.changeLog ?? []), rec] };
  return log(next, meta.by, 'change', `예약 정보 변경 — ${changeSummary(items)}`);
}

export interface InquiryInput {
  eventType: EventType;
  date: string;
  time: string;
  hallId?: HallId;
  guests: number;
  customer: Customer;
  honoreeValues: Requirements;
  memo?: string;
  source?: Booking['source'];
}

export function createBooking(input: InquiryInput): Booking {
  const cfg = eventConfig(input.eventType);
  const honorees = honoreesFromForm(input.eventType, input.honoreeValues);
  const requirements: Requirements = { ...defaultRequirements(input.eventType), guestsAdult: input.guests };
  if (input.hallId) requirements.hallId = input.hallId;
  const location = input.eventType === 'catering' ? String(input.honoreeValues.location ?? '') : undefined;
  if (location) requirements.location = location;
  const t = nowIso();
  const b: Booking = {
    id: bookingToken(),
    accessCode: accessCode(),
    eventType: input.eventType,
    date: input.date,
    time: input.time,
    hallId: cfg.usesHall ? input.hallId : undefined,
    location,
    guests: input.guests,
    customer: input.customer,
    honorees,
    inquiryMemo: input.memo,
    source: input.source ?? 'web',
    requirements,
    adjustRequests: [],
    payments: [],
    prepTasks: [],
    checklist: [],
    daySchedule: [],
    photos: [],
    timeline: [],
    emails: [],
    createdAt: t,
    updatedAt: t,
  };
  const where = cfg.usesHall ? hallName(input.hallId) : location || '출장';
  return log(b, 'customer', 'created', `${cfg.label} 문의 접수 — ${formatDate(input.date)} ${input.time} · ${where} · ${input.guests}명`);
}

export function saveRequirements(b: Booking, req: Requirements): Booking {
  return { ...b, requirements: req, updatedAt: nowIso() };
}

export function submitRequirements(b: Booking, req: Requirements, actor: Actor = 'customer', who?: string): Booking {
  const adults = Number(req.guestsAdult ?? b.guests) || b.guests;
  const kids = Number(req.guestsKids ?? 0) || 0;
  const hallId = (req.hallId as HallId | undefined) ?? b.hallId;
  const resubmit = !!b.requirementsSubmittedAt;
  const next: Booking = {
    ...b,
    requirements: req,
    guests: adults + kids,
    hallId: b.eventType === 'catering' ? undefined : hallId,
    location: b.eventType === 'catering' ? String(req.location ?? b.location ?? '') : b.location,
    requirementsSubmittedAt: nowIso(),
  };
  const logged = log(next, actor, 'requirements', resubmit ? '필요사항을 수정해 다시 제출했어요' : `필요사항 제출 완료 (총 ${adults + kids}명)`);
  // 다시 제출하면서 인원 · 홀 · 장소가 바뀌면 변경 내역에도 남깁니다
  return resubmit ? recordChanges(b, logged, { by: actor === 'admin' ? 'admin' : 'customer', who: who ?? (actor === 'admin' ? '관리자' : b.customer.name) }) : logged;
}

export function reopenRequirements(b: Booking): Booking {
  return log({ ...b, requirementsSubmittedAt: undefined }, 'customer', 'requirements', '필요사항 수정을 시작했어요');
}

export function saveQuoteDraft(b: Booking, q: Quote): Booking {
  return { ...b, quote: { ...q, status: b.quote?.status === 'sent' && q.status === 'sent' ? 'sent' : q.status, updatedAt: nowIso() }, updatedAt: nowIso() };
}

export function sendQuote(b: Booking, q: Quote): Booking {
  const t = calcQuote(q);
  const quote: Quote = { ...q, status: 'sent', sentAt: nowIso(), updatedAt: nowIso() };
  const adjustRequests = b.adjustRequests.map((r): AdjustRequest => (r.status === 'open' ? { ...r, status: 'resolved', reply: r.reply ?? `견적서 v${q.version}에 반영했어요.`, repliedAt: r.repliedAt ?? nowIso() } : r));
  return log({ ...b, quote, adjustRequests }, 'admin', 'quote', `견적서 v${q.version} 발송 — 총 ${t.total.toLocaleString('ko-KR')}원${q.discountRate ? ` (할인 ${q.discountRate}%)` : ''}`);
}

export function requestAdjust(b: Booking, message: string): Booking {
  const r: AdjustRequest = { id: uid('ar'), at: nowIso(), message, status: 'open' };
  return log({ ...b, adjustRequests: [...b.adjustRequests, r] }, 'customer', 'adjust', `견적 조정 요청: ${message}`);
}

export function replyAdjust(b: Booking, id: string, reply: string, resolve = true): Booking {
  const adjustRequests = b.adjustRequests.map((r): AdjustRequest => (r.id === id ? { ...r, reply, repliedAt: nowIso(), status: resolve ? 'resolved' : r.status } : r));
  return log({ ...b, adjustRequests }, 'admin', 'adjust', `조정 요청 답변: ${reply}`);
}

export function addPayment(b: Booking, kind: Payment['kind'], amount: number, method: PaymentMethod, actor: Actor = 'customer', memo?: string): Booking {
  const p: Payment = { id: uid('pay'), kind, amount, method, paidAt: nowIso(), receiptNo: receiptNo(), memo };
  let next: Booking = { ...b, payments: [...b.payments, p] };
  if (kind === 'deposit') {
    if (next.quote) next.quote = { ...next.quote, status: 'accepted', acceptedAt: nowIso() };
    if (!next.prepTasks.length) next = { ...next, ...generatePrep(next, todayKST(clock())) };
  }
  const label = kind === 'deposit' ? '예약금' : '잔금';
  return log(next, actor, 'payment', `${label} ${amount.toLocaleString('ko-KR')}원 결제 완료 (${methodLabel(method)})${kind === 'deposit' ? ' — 예약 확정' : ''}`);
}

export function methodLabel(m: PaymentMethod): string {
  return { card: '신용·체크카드', transfer: '무통장입금', kakaopay: '카카오페이', onsite: '현장 결제' }[m];
}

/** 고객이 예약금을 입금하고 ‘입금했어요’를 누릅니다. 관리자가 입금을 확인하면 addPayment 로 예약이 확정돼요. */
export function notifyTransfer(b: Booking, depositor: string, amount: number): Booking {
  const transferNotice = { depositor: depositor.trim(), amount, at: nowIso() };
  return log({ ...b, transferNotice }, 'customer', 'payment', `예약금 ${amount.toLocaleString('ko-KR')}원 입금 알림 (입금자명 ${transferNotice.depositor}) — 입금 확인 대기`);
}

/** 고객이 사진·영상 수정을 요청합니다 */
export function requestRevision(b: Booking, mediaIds: string[], message: string): Booking {
  const r: RevisionRequest = { id: uid('rv'), at: nowIso(), mediaIds, message: message.trim(), status: 'open' };
  return log({ ...b, revisionRequests: [...(b.revisionRequests ?? []), r] }, 'customer', 'revision', `사진·영상 수정 요청${mediaIds.length ? ` (${mediaIds.length}건)` : ''}: ${r.message}`);
}

export function replyRevision(b: Booking, id: string, reply: string): Booking {
  const revisionRequests = (b.revisionRequests ?? []).map((r): RevisionRequest => (r.id === id ? { ...r, reply: reply.trim(), repliedAt: nowIso(), status: 'done' } : r));
  return log({ ...b, revisionRequests }, 'admin', 'revision', `수정 요청 반영: ${reply.trim()}`);
}

export function startPrep(b: Booking, actor: Actor = 'customer'): Booking {
  if (b.prepStartedAt) return b;
  const base = b.prepTasks.length ? b : { ...b, ...generatePrep(b, todayKST(clock())) };
  return log({ ...base, prepStartedAt: nowIso() }, actor, 'prep', '준비 사항 확인을 시작했어요');
}

export function setTaskStatus(b: Booking, id: string, status: TaskStatus, note?: string): Booking {
  const task = b.prepTasks.find((t) => t.id === id);
  if (!task) return b;
  const prepTasks = b.prepTasks.map((t): PrepTask => (t.id === id ? { ...t, status, note: note ?? t.note, updatedAt: nowIso() } : t));
  const label = { todo: '준비 예정', doing: '진행 중', done: '완료' }[status];
  return log({ ...b, prepTasks }, 'admin', 'prep', `[준비] ${task.title} → ${label}${note ? ` · ${note}` : ''}`, !task.visibleToCustomer);
}

export function upsertTask(b: Booking, t: PrepTask): Booking {
  const exists = b.prepTasks.some((x) => x.id === t.id);
  const prepTasks = exists ? b.prepTasks.map((x) => (x.id === t.id ? { ...t, updatedAt: nowIso() } : x)) : [...b.prepTasks, { ...t, updatedAt: nowIso() }];
  prepTasks.sort((a, z) => a.dueDate.localeCompare(z.dueDate));
  return exists ? { ...b, prepTasks, updatedAt: nowIso() } : log({ ...b, prepTasks }, 'admin', 'prep', `[준비] 항목 추가: ${t.title}`, !t.visibleToCustomer);
}

export function removeTask(b: Booking, id: string): Booking {
  return { ...b, prepTasks: b.prepTasks.filter((t) => t.id !== id), updatedAt: nowIso() };
}

export function toggleChecklist(b: Booking, id: string, done: boolean, actor: Actor = 'customer'): Booking {
  const item = b.checklist.find((c) => c.id === id);
  if (!item) return b;
  const checklist = b.checklist.map((c): ChecklistItem => (c.id === id ? { ...c, done, doneAt: done ? nowIso() : undefined } : c));
  return log({ ...b, checklist }, actor, 'checklist', `[체크리스트] ${item.title} ${done ? '완료' : '완료 취소'}`);
}

export function addChecklist(b: Booking, title: string, dueDate: string, actor: Actor, description?: string, kind?: ChecklistKind): Booking {
  const item: ChecklistItem = { id: uid('ck'), title, description, ...(kind ? { kind } : {}), dueDate, done: false, addedBy: actor === 'customer' ? 'customer' : 'admin' };
  const checklist = [...b.checklist, item].sort((a, z) => a.dueDate.localeCompare(z.dueDate));
  return log({ ...b, checklist }, actor, 'checklist', `[체크리스트] 항목 추가: ${title}`);
}

/** 기본 체크리스트를 지금 템플릿(홀 관련 확인 · 준비 항목)으로 다시 맞춥니다. */
export function resetChecklistTemplate(b: Booking): Booking {
  return log({ ...b, checklist: refreshChecklist(b, todayKST(clock())) }, 'admin', 'checklist', '[체크리스트] 기본 항목을 지금 템플릿으로 다시 맞췄어요', true);
}

export function removeChecklist(b: Booking, id: string): Booking {
  return { ...b, checklist: b.checklist.filter((c) => c.id !== id), updatedAt: nowIso() };
}

// ───────── 행사 자료 (고객 · 관리자 업로드) ─────────

export interface UploadInput {
  path: string;
  name: string;
  size: number;
  type: string;
  note?: string;
  /** 체크리스트 항목과 연결하면 그 항목을 완료로 표시합니다 (예: ‘식전 영상 파일 보내기’) */
  checklistId?: string;
}

export function addUpload(b: Booking, f: UploadInput, actor: 'customer' | 'admin'): Booking {
  const item = f.checklistId ? b.checklist.find((c) => c.id === f.checklistId) : undefined;
  const u: UploadedFile = {
    id: uid('up'),
    at: nowIso(),
    by: actor,
    name: f.name.slice(0, 200),
    path: f.path,
    size: Math.round(f.size),
    type: f.type || 'application/octet-stream',
    ...(f.note?.trim() ? { note: f.note.trim().slice(0, 300) } : {}),
    ...(item ? { checklistId: item.id } : {}),
  };
  const checklist = item && !item.done ? b.checklist.map((c): ChecklistItem => (c.id === item.id ? { ...c, done: true, doneAt: u.at } : c)) : b.checklist;
  const who = actor === 'customer' ? '' : '담당자가 ';
  return log({ ...b, uploads: [...(b.uploads ?? []), u], checklist }, actor, 'upload', `${who}자료를 올렸어요 — ${u.name}${item ? ` (체크리스트 ‘${item.title}’ 완료)` : ''}`);
}

/** 자료 지우기 (관리자) — 기록은 남기고 파일만 지웠다고 표시합니다 */
export function removeUpload(b: Booking, id: string): Booking {
  const u = (b.uploads ?? []).find((x) => x.id === id);
  if (!u) return b;
  return log({ ...b, uploads: (b.uploads ?? []).map((x) => (x.id === id ? { ...x, removedAt: nowIso() } : x)) }, 'admin', 'upload', `자료 삭제 — ${u.name}`, true);
}

export function addNote(b: Booking, message: string, internal: boolean): Booking {
  return log(b, 'admin', 'note', message, internal);
}

export function releasePhotos(b: Booking, release: boolean): Booking {
  return log({ ...b, photosReleasedAt: release ? nowIso() : undefined }, 'admin', 'photos', release ? `행사 사진 ${b.photos.length}장 공개` : '행사 사진 비공개 전환');
}

export function cancelBooking(b: Booking, reason: string, by = '관리자'): Booking {
  return log({ ...closeCancelRequests(b, 'done', by), cancelledAt: nowIso() }, 'admin', 'cancel', `예약 취소 — ${reason}`);
}

// ───────── 고객 취소 요청 ─────────
// 고객은 취소를 직접 할 수 없고 요청만 남깁니다 → 담당자에게 알림 → 관리자에서 취소(계약 취소 · 환불)하거나 답변합니다.

export function openCancelRequest(b: Booking): CancelRequest | undefined {
  return (b.cancelRequests ?? []).find((r) => r.status === 'open');
}

export function requestCancel(b: Booking, reason: string): Booking {
  if (b.cancelledAt) throw new Error('이미 취소된 예약이에요.');
  if (openCancelRequest(b)) throw new Error('이미 취소 요청이 접수되어 있어요. 담당자가 곧 연락드릴게요.');
  const r: CancelRequest = { id: uid('cr'), at: nowIso(), reason: reason.trim(), status: 'open' };
  return log({ ...b, cancelRequests: [...(b.cancelRequests ?? []), r] }, 'customer', 'cancel_request', `취소를 요청했어요 — ${r.reason}`);
}

/** 열린 취소 요청을 처리 완료(done) 또는 유지(declined — 상담 후 행사 진행)로 닫습니다 */
export function answerCancelRequest(b: Booking, status: 'done' | 'declined', reply: string, by: string): Booking {
  const open = openCancelRequest(b);
  if (!open) throw new Error('열린 취소 요청이 없어요.');
  const next = closeCancelRequests(b, status, by, reply);
  return log(next, 'admin', 'cancel_request', status === 'done' ? `취소 요청 처리 완료${reply.trim() ? ` — ${reply.trim()}` : ''}` : `취소 요청 답변 — ${reply.trim() || '상담 후 행사를 그대로 진행해요'}`);
}

function closeCancelRequests(b: Booking, status: 'done' | 'declined', by: string, reply?: string): Booking {
  if (!openCancelRequest(b)) return b;
  const at = nowIso();
  return {
    ...b,
    cancelRequests: (b.cancelRequests ?? []).map((r) => (r.status === 'open' ? { ...r, status, handledAt: at, handledBy: by, ...(reply?.trim() ? { reply: reply.trim() } : {}) } : r)),
  };
}

export function isPast(b: Booking, today = todayKST()): boolean {
  return b.date < today;
}

// ───────── 계약서 ─────────

export interface ContractChangeInput {
  requester: string;
  channel: ContractChange['channel'];
  staff: string;
  amountDelta: number;
  settlement: ContractChange['settlement'];
  memo: string;
}

/**
 * 계약서를 발행합니다. 첫 발행은 1판, 그 뒤로는 변경 기록(change)이 꼭 있어야 하고
 * 바뀐 칸(변경 전 → 변경 후)은 이전 판과 비교해 자동으로 남깁니다. 발행된 판과 변경 기록은 고치지 않습니다.
 */
export function issueContract(b: Booking, templateId: ContractTemplateId, values: Record<string, string>, staff: string, change?: ContractChangeInput): Booking {
  if (activeCancellation(b)) throw new Error('취소된 계약이에요. 취소를 철회한 뒤 다시 발행해 주세요.');
  const prev = b.contract?.versions ?? [];
  const last = prev[prev.length - 1];
  const version = prev.length + 1;
  const clean = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v ?? '')]));
  const issued: ContractVersion = { version, templateId, values: clean, issuedAt: nowIso(), issuedBy: staff };
  const changes = b.contract?.changes ?? [];
  let record: ContractChange | undefined;
  if (last) {
    if (!change) throw new Error('변경 계약서는 변경 기록(요청자·경로·사유)을 함께 남겨야 해요.');
    const items = last.templateId === templateId ? contractDiff(templateId, last.values, clean) : [{ key: 'templateId', label: '계약서 양식', before: contractTemplate(last.templateId).label, after: contractTemplate(templateId).label }];
    if (!items.length) throw new Error('이전 계약서와 달라진 내용이 없어요.');
    record = { id: uid('chg'), at: nowIso(), version, items, ...change };
  }
  const next: Booking = { ...b, contract: { ...b.contract, versions: [...prev, issued], changes: record ? [...changes, record] : changes } };
  const label = contractTemplate(templateId).label;
  return log(next, 'admin', 'contract', record ? `계약서 v${version} 발행 (변경 ${record.items.length}건: ${record.items.slice(0, 3).map((i) => i.label).join(', ')}${record.items.length > 3 ? ' 외' : ''})` : `${label} v1 발행`);
}

/** 고객이 최신 계약서 내용을 확인했습니다 */
export function confirmContract(b: Booking, version: number): Booking {
  const versions = b.contract?.versions ?? [];
  const last = versions[versions.length - 1];
  if (!last || last.version !== version || last.confirmedAt) return b;
  const next: Booking = { ...b, contract: { ...b.contract!, versions: [...versions.slice(0, -1), { ...last, confirmedAt: nowIso() }] } };
  return log(next, 'customer', 'contract', `계약서 v${version} 내용 확인`);
}

export interface ContractCancelInput {
  requester: string;
  channel: ContractCancellation['channel'];
  staff: string;
  reason: string;
  penalty: number;
  refund: number;
  rule?: string;
  /** 예약도 함께 취소 (캘린더·자동 메일에서 빠짐) */
  withBooking: boolean;
}

/**
 * 계약을 취소합니다 — 언제든(확인 전·후, 결제 전·후) 가능하고, 위약금·환불 금액은 직원이 정한 대로 남깁니다.
 * 취소 기록은 지우지 않고 쌓이며, 철회(restoreContract)도 새 기록으로 남습니다.
 */
export function cancelContract(b: Booking, input: ContractCancelInput): Booking {
  if (!b.contract?.versions.length) throw new Error('발행된 계약서가 없어요.');
  if (activeCancellation(b)) throw new Error('이미 취소된 계약이에요.');
  const record: ContractCancellation = { id: uid('ccl'), at: nowIso(), kind: 'cancel', ...input, rule: input.rule ?? '' };
  const next: Booking = {
    ...closeCancelRequests(b, 'done', input.staff),
    ...(input.withBooking ? { cancelledAt: record.at } : {}),
    contract: { ...b.contract, cancellations: [...(b.contract.cancellations ?? []), record] },
  };
  const money = `위약금 ${won(input.penalty)} · 환불 ${won(input.refund)}`;
  return log(next, 'admin', 'cancel', `계약 취소${input.withBooking ? ' (예약 함께 취소)' : ''} — ${input.reason} · ${money}`);
}

/** 계약 취소를 철회합니다 (예약 취소도 함께 되돌릴 수 있음) */
export function restoreContract(b: Booking, input: { requester: string; channel: ContractCancellation['channel']; staff: string; reason: string; withBooking: boolean }): Booking {
  if (!activeCancellation(b)) throw new Error('취소된 계약이 아니에요.');
  const record: ContractCancellation = { id: uid('ccl'), at: nowIso(), kind: 'restore', ...input, penalty: 0, refund: 0, rule: '' };
  const next: Booking = {
    ...b,
    cancelledAt: input.withBooking ? undefined : b.cancelledAt,
    contract: { ...b.contract!, cancellations: [...(b.contract!.cancellations ?? []), record] },
  };
  return log(next, 'admin', 'cancel', `계약 취소 철회${input.withBooking && b.cancelledAt ? ' · 예약 복구' : ''} — ${input.reason}`);
}

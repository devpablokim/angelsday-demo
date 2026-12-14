// 직원 알림 — 고객이 취소 요청 · 자료 업로드 · 인원/홀 변경을 하면 담당자에게 보낼 메일 내용 (순수 함수, 서버와 데모 공용)
import { changeSummary } from './changes';
import { formatDate } from './dates';
import type { EmailContent } from './emailRules';
import { headlinePlain } from './eventTypes';
import { customerLabel } from './relations';
import type { Booking, NotifySettings } from './types';
import { hallName } from './venue';

export type StaffNoticeKind = 'cancel' | 'upload' | 'change';

export interface StaffNotice {
  /** 중복 발송 방지 키 (요청 · 파일 · 변경 기록 ID) */
  id: string;
  kind: StaffNoticeKind;
  content: EmailContent;
}

const KIND_ENABLED: Record<StaffNoticeKind, keyof NotifySettings> = { cancel: 'onCancel', upload: 'onUpload', change: 'onChange' };

export function noticeEnabled(s: NotifySettings, kind: StaffNoticeKind): boolean {
  return s.emails.length > 0 && s[KIND_ENABLED[kind]] !== false;
}

function kb(n: number) {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`;
}

/** 이전 → 이후 예약에서 새로 생긴 고객 행동만 골라 알림으로 만듭니다 */
export function staffNotices(before: Booking | null, after: Booking, adminBaseUrl: string): StaffNotice[] {
  if (!before) return [];
  const url = `${adminBaseUrl.replace(/\/$/, '')}/admin/bookings/${after.id}`;
  const event = headlinePlain(after.eventType, after.honorees).replace(/까지$/, '');
  const facts = [
    { label: '행사', value: event },
    { label: '일시', value: `${formatDate(after.date)} ${after.time}` },
    { label: '장소', value: after.eventType === 'catering' ? after.location || '출장' : hallName(after.hallId) },
    { label: '예약자', value: `${customerLabel(after.customer)} · ${after.customer.phone}` },
    ...(after.manager?.name ? [{ label: '담당', value: after.manager.name }] : []),
  ];
  const out: StaffNotice[] = [];

  const seenCancel = new Set((before.cancelRequests ?? []).map((r) => r.id));
  for (const r of after.cancelRequests ?? []) {
    if (seenCancel.has(r.id) || r.status !== 'open') continue;
    out.push({
      id: r.id,
      kind: 'cancel',
      content: {
        subject: `[취소 요청] ${event} · ${formatDate(after.date)}`,
        preheader: `${after.customer.name}님이 취소를 요청했어요 — ${r.reason}`,
        title: '고객이 취소를 요청했어요',
        paragraphs: [`“${r.reason}”`, '고객은 요청만 남겼고 예약은 아직 그대로예요. 통화로 확인한 뒤 관리자 화면에서 취소(계약 취소 · 위약금 · 환불 기록)하거나, 진행하기로 했다면 답변을 남겨 주세요.'],
        facts,
        cta: { label: '관리자에서 처리하기', url },
      },
    });
  }

  const seenUpload = new Set((before.uploads ?? []).map((u) => u.id));
  const fresh = (after.uploads ?? []).filter((u) => !seenUpload.has(u.id) && u.by === 'customer');
  if (fresh.length) {
    out.push({
      id: fresh[0].id,
      kind: 'upload',
      content: {
        subject: `[자료 도착] ${event} · ${fresh.length === 1 ? fresh[0].name : `${fresh[0].name} 외 ${fresh.length - 1}개`}`,
        preheader: `${after.customer.name}님이 행사 자료를 올렸어요`,
        title: '고객이 행사 자료를 올렸어요',
        paragraphs: fresh.map((u) => `• ${u.name} (${kb(u.size)})${u.note ? ` — ${u.note}` : ''}`),
        facts,
        cta: { label: '자료 확인하기', url: `${url}?tab=files` },
      },
    });
  }

  const seenChange = new Set((before.changeLog ?? []).map((c) => c.id));
  for (const c of after.changeLog ?? []) {
    if (seenChange.has(c.id) || c.by !== 'customer') continue;
    out.push({
      id: c.id,
      kind: 'change',
      content: {
        subject: `[정보 변경] ${event} · ${c.items.map((i) => i.label).join(' · ')}`,
        preheader: changeSummary(c.items),
        title: '고객이 예약 정보를 바꿨어요',
        paragraphs: [...c.items.map((i) => `• ${i.label}: ${i.before || '없음'} → ${i.after || '없음'}`), '견적 · 좌석 · 식사 수량에 반영이 필요한지 확인해 주세요.'],
        facts,
        cta: { label: '예약 보기', url },
      },
    });
  }
  return out;
}

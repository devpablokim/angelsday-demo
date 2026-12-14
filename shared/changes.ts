// 예약 정보 변경 내역 — 예약자 · 인원 · 일시 · 홀 등이 바뀌면 변경 전 → 후와 바꾼 사람을 남깁니다.
import { formatDate } from './dates';
import { customerLabel } from './relations';
import type { Booking, ChangeItem } from './types';
import { hallName } from './venue';

interface Field {
  key: string;
  label: string;
  get: (b: Booking) => string;
}

const FIELDS: Field[] = [
  { key: 'customer', label: '예약자', get: (b) => customerLabel(b.customer) },
  { key: 'phone', label: '연락처', get: (b) => b.customer.phone },
  { key: 'email', label: '이메일', get: (b) => b.customer.email },
  { key: 'date', label: '행사일', get: (b) => (b.date ? formatDate(b.date) : '') },
  { key: 'time', label: '시간', get: (b) => b.time },
  { key: 'hall', label: '홀', get: (b) => (b.eventType === 'catering' ? '' : b.hallId ? hallName(b.hallId) : '') },
  { key: 'location', label: '행사 장소', get: (b) => (b.eventType === 'catering' ? (b.location ?? '') : '') },
  { key: 'guests', label: '총 인원', get: (b) => `${b.guests}명` },
  { key: 'kids', label: '소인', get: (b) => (Number(b.requirements.guestsKids ?? 0) ? `${Number(b.requirements.guestsKids)}명` : '') },
  { key: 'manager', label: '담당 플래너', get: (b) => [b.manager?.name, b.manager?.phone].filter(Boolean).join(' · ') },
  { key: 'calendarTitle', label: '캘린더 표시 행사명', get: (b) => b.calendarTitle ?? '' },
];

/** 두 예약 사이에서 바뀐 칸 */
export function diffBooking(before: Booking, after: Booking): ChangeItem[] {
  const items: ChangeItem[] = [];
  for (const f of FIELDS) {
    const a = f.get(before);
    const z = f.get(after);
    if (a !== z) items.push({ key: f.key, label: f.label, before: a, after: z });
  }
  return items;
}

/** 타임라인용 한 줄 요약 — ‘인원 120명 → 140명, 예약자 홍길동 → 홍길순 (신부)’ */
export function changeSummary(items: ChangeItem[]): string {
  return items.map((i) => `${i.label} ${i.before || '없음'} → ${i.after || '없음'}`).join(', ');
}

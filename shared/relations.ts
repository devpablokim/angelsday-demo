// 예약하신 분(문의자)과 행사 주인공의 관계 — 누가 예약했는지 남기기 위해 행사 종류별로 고릅니다.
import type { Customer, EventType } from './types';

export const RELATION_OTHER = '기타';

/** 행사 종류별 선택지. 마지막 '기타'를 고르면 직접 입력합니다. */
export const RELATION_OPTIONS: Record<EventType, string[]> = {
  wedding: ['신랑', '신부', '신랑 아버지', '신랑 어머니', '신부 아버지', '신부 어머니', RELATION_OTHER],
  dol: ['아빠', '엄마', '할아버지 · 할머니', RELATION_OTHER],
  birthday: ['본인 (주인공)', '자녀', '배우자', '손주', RELATION_OTHER],
  corporate: ['행사 담당자', '대표 · 임원', '대리 문의', RELATION_OTHER],
  catering: ['행사 담당자', '대표 · 임원', '대리 문의', RELATION_OTHER],
};

/** 가족 행사는 누가 예약했는지 꼭 받습니다 */
export const RELATION_REQUIRED: Record<EventType, boolean> = { wedding: true, dol: true, birthday: true, corporate: false, catering: false };

/** '성춘향 (신부)' */
export function customerLabel(c: Pick<Customer, 'name' | 'relation'>): string {
  return c.relation?.trim() ? `${c.name} (${c.relation.trim()})` : c.name;
}

/** 신부 쪽(신부 · 신부 부모님) 예약인지 — 계약서 연락처 칸을 고를 때 */
export function isBrideSide(c: Pick<Customer, 'relation'>): boolean {
  return /^신부/.test(c.relation ?? '');
}

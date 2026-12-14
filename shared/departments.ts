// 부서별 보기 — 조리부 · 연회부 담당자가 기간 안의 행사를 자기 일에 필요한 정보만 모아 봅니다.
import { displayValue, EVENT_TYPES, isFieldVisible, type FieldDef } from './eventTypes';
import type { Booking, QuoteLine } from './types';
import { hallName } from './venue';

export type Dept = 'kitchen' | 'banquet';

export const DEPTS: Record<Dept, { label: string; desc: string }> = {
  kitchen: { label: '조리부', desc: '식수(대인 · 소인) · 메뉴 · 음료 · 알레르기 · 케이크 · 출장 세팅 시각' },
  banquet: { label: '연회부', desc: '홀 · 인원 · 예식 구성 · 꽃 · 장비 · 진행 · 당일 진행표' },
};

export interface DeptLine {
  label: string;
  value: string;
  /** 꼭 봐야 하는 칸 (알레르기 등) */
  warn?: boolean;
}

/** 조리부가 챙기는 견적 항목 */
const KITCHEN_KEYS = new Set(['wed_cake', 'wed_paebaek', 'wed_afterparty', 'cat_coffee', 'cat_finger', 'cat_vip', 'cat_korean', 'cat_full_buffet', 'cat_lunchbox', 'cat_homeparty']);
/** 부서와 상관없는 비용 항목 */
const FEE_KEYS = new Set(['cat_far1', 'cat_far2', 'cat_night', 'cat_stairs', 'cat_box_delivery']);
const KITCHEN_SECTIONS = new Set(['food', 'menu']);
const SKIP_SECTIONS = new Set(['billing', 'notes']);
/** 머리줄(일시 · 홀 · 인원)에 이미 보이는 칸 */
const HEAD_KEYS = new Set(['hallId', 'guestsAdult', 'guestsKids', 'location', 'organization', 'eventName']);
/** 조리부가 보는 출장 정보 */
const CATERING_KITCHEN_KEYS = ['setupTime', 'endTime', 'region', 'venueType', 'elevator', 'parking'];

const isKitchenLine = (l: QuoteLine) => l.category === '식사' || l.category === '음료' || (!!l.catalogKey && KITCHEN_KEYS.has(l.catalogKey));

export function headcount(b: Booking): { adults: number; kids: number } {
  const kids = Number(b.requirements.guestsKids ?? 0) || 0;
  const adults = Number(b.requirements.guestsAdult ?? 0) || Math.max(0, b.guests - kids);
  return { adults, kids };
}

function qtyText(l: QuoteLine) {
  return l.qty > 1 || /명|인|개|세트|병/.test(l.unit) ? `${l.label} ${l.qty}${l.unit}` : l.label;
}

/** 값이 있는 칸만 (끈 토글 · ‘없음’ 선택은 빼기) */
function meaningful(f: FieldDef, v: unknown): string | null {
  if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return null;
  if (f.kind === 'toggle') return v ? '예' : null;
  if (f.kind === 'counter' && !Number(v)) return null;
  if (f.options && !Array.isArray(v) && String(v) === 'none') return null;
  const s = displayValue(f, v as never);
  return s === '—' ? null : s;
}

function fieldsOf(b: Booking): { section: string; f: FieldDef }[] {
  return EVENT_TYPES[b.eventType].sections.flatMap((s) => s.fields.map((f) => ({ section: s.id, f }))).filter(({ f }) => isFieldVisible(f, b.requirements));
}

export function deptLines(b: Booking, dept: Dept): DeptLine[] {
  const r = b.requirements;
  const lines: DeptLine[] = [];
  const quoteLines = b.quote?.lines.filter((l) => l.qty > 0) ?? [];
  const seen = new Set<string>();
  const push = (label: string, value: string | null | undefined, warn?: boolean) => {
    if (!value?.trim() || seen.has(label)) return;
    seen.add(label);
    lines.push({ label, value: value.trim(), ...(warn ? { warn } : {}) });
  };

  if (dept === 'kitchen') {
    const food = quoteLines.filter((l) => l.category === '식사' || (l.catalogKey && KITCHEN_KEYS.has(l.catalogKey) && l.category === '케이터링'));
    const drink = quoteLines.filter((l) => l.category === '음료');
    const extra = quoteLines.filter((l) => isKitchenLine(l) && !food.includes(l) && !drink.includes(l));
    const fields = fieldsOf(b);
    const fieldVal = (key: string) => {
      const x = fields.find(({ f }) => f.key === key);
      return x ? meaningful(x.f, r[key]) : null;
    };
    push('메뉴', food.length ? food.map(qtyText).join(' · ') : (fieldVal('menuTier') ?? fieldVal('serviceType')));
    push('음료 · 주류', drink.length ? drink.map(qtyText).join(' · ') : fieldVal('drinks'));
    push('추가 주문', extra.map(qtyText).join(' · '));
    for (const { section, f } of fields) {
      if (!KITCHEN_SECTIONS.has(section) || ['menuTier', 'drinks', 'serviceType', 'allergy'].includes(f.key)) continue;
      push(f.label, meaningful(f, r[f.key]));
    }
    push('알레르기 · 채식', String(r.allergy ?? ''), true);
    if (b.eventType === 'catering') {
      for (const key of CATERING_KITCHEN_KEYS) {
        const x = fields.find(({ f }) => f.key === key);
        if (x) push(x.f.label, meaningful(x.f, r[key]));
      }
    }
  } else {
    for (const { section, f } of fieldsOf(b)) {
      if (KITCHEN_SECTIONS.has(section) || SKIP_SECTIONS.has(section) || HEAD_KEYS.has(f.key)) continue;
      push(f.label, meaningful(f, r[f.key]));
    }
    // 필요사항 칸으로 이미 보이는 항목은 빼고, 담당자가 견적에 따로 넣은 것만
    const covered = new Set(fieldsOf(b).flatMap(({ f }) => [f.catalogKey, ...(f.options ?? []).map((o) => o.catalogKey)]).filter(Boolean));
    const items = quoteLines.filter((l) => !isKitchenLine(l) && !(l.catalogKey && (FEE_KEYS.has(l.catalogKey) || covered.has(l.catalogKey))) && l.category !== '대관');
    push('추가 견적 항목', items.map(qtyText).join(' · '));
    if (b.daySchedule.length) push('당일 진행표', b.daySchedule.map((s) => `${s.time} ${s.title}`).join('\n'));
  }
  push('요청 사항', String(r.requests ?? ''));
  return lines;
}

/** 머리줄 — ‘13:30 · 러블리룸 · 대인 100 · 소인 8’ */
export function deptPlace(b: Booking): string {
  return b.eventType === 'catering' ? `출장 · ${b.location || String(b.requirements.location ?? '') || '장소 미정'}` : hallName(b.hallId);
}

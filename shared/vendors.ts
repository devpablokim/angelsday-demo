// 협력업체 — 업체마다 맡는 견적 항목(catalogKey)을 정해 두면, 그 항목이 들어간 행사가 자동으로 업체 행사 리스트에 들어갑니다.
// 예약 상세에서 업체를 직접 지정할 수도 있어요(booking.vendorIds).
import { formatDate } from './dates';
import { displayValue, EVENT_TYPES, isFieldVisible, calendarName } from './eventTypes';
import { buildQuoteLines } from './quote';
import type { Booking, Catalog, ISODate, QuoteLine, Vendor } from './types';
import { hallName, VENUE } from './venue';

export const VENDOR_FIELDS = ['꽃장식', '돌상 · 상차림', '스냅 · 영상', '사회 · 축가 · 주례', '공연', '떡 · 답례품', '케이크', '음향 · 장비 · 렌탈', '현수막 · 포토월', '기타'];

/** 분야를 고르면 먼저 체크해 두는 견적 항목 */
export const FIELD_PRESET_KEYS: Record<string, (key: string) => boolean> = {
  꽃장식: (k) => /flower/.test(k),
  '돌상 · 상차림': (k) => /^(dol_table|bd_table)/.test(k),
  '스냅 · 영상': (k) => /^photo_/.test(k) || k === 'av_video_make',
  '사회 · 축가 · 주례': (k) => /^(mc|mc_dol|singer|officiant)$/.test(k),
  공연: (k) => /^perf_/.test(k),
  '떡 · 답례품': (k) => /^gift_/.test(k),
  케이크: (k) => k === 'wed_cake',
  '음향 · 장비 · 렌탈': (k) => /^(av_|eq_)/.test(k) && k !== 'av_video_make',
  '현수막 · 포토월': (k) => /^deco_/.test(k),
};

/** 예약에 들어간 항목 — 견적이 있으면 견적, 없으면 필요사항으로 계산 */
export function bookingLines(b: Booking, catalog: Catalog): QuoteLine[] {
  if (b.quote) return b.quote.lines.filter((l) => l.qty > 0);
  return b.requirementsSubmittedAt ? buildQuoteLines(b, catalog) : [];
}

export interface VendorEvent {
  booking: Booking;
  /** 이 업체가 맡는 항목 */
  items: QuoteLine[];
  /** 필요사항 중 이 업체가 알아야 할 칸 (같은 묶음의 색감 · 메모 등) */
  details: { label: string; value: string }[];
  manual: boolean;
}

function details(b: Booking, keys: Set<string>): { label: string; value: string }[] {
  const out: { label: string; value: string }[] = [];
  for (const s of EVENT_TYPES[b.eventType].sections) {
    const hit = s.fields.some((f) => {
      const v = b.requirements[f.key];
      if (f.catalogKey && keys.has(f.catalogKey) && v) return true;
      return (f.options ?? []).some((o) => o.catalogKey && keys.has(o.catalogKey) && (Array.isArray(v) ? v.includes(o.value) : v === o.value));
    });
    if (!hit) continue;
    for (const f of s.fields) {
      if (!isFieldVisible(f, b.requirements)) continue;
      // 다른 업체 몫의 칸(가격 항목이 따로 있는 칸)은 빼고, 이 업체 항목 · 메모 · 색감 같은 칸만
      const own = [f.catalogKey, ...(f.options ?? []).map((o) => o.catalogKey)].filter((k): k is string => !!k);
      if (own.length && !own.some((k) => keys.has(k))) continue;
      const v = b.requirements[f.key];
      if (v === undefined || v === '' || v === false || v === 'none' || (Array.isArray(v) && !v.length)) continue;
      const text = displayValue(f, v);
      if (text !== '—') out.push({ label: f.label, value: f.kind === 'toggle' ? '예' : text });
    }
  }
  return out;
}

export function vendorEvent(v: Vendor, b: Booking, catalog: Catalog): VendorEvent | null {
  const keys = new Set(v.catalogKeys ?? []);
  const lines = bookingLines(b, catalog);
  const items = lines.filter((l) => l.catalogKey && keys.has(l.catalogKey));
  const manual = !!b.vendorIds?.includes(v.id);
  if (!items.length && !manual) return null;
  return { booking: b, items, details: details(b, keys), manual };
}

export function vendorEvents(v: Vendor, bookings: Booking[], catalog: Catalog, from: ISODate, to: ISODate): VendorEvent[] {
  return bookings
    .filter((b) => !b.cancelledAt && b.date >= from && b.date <= to)
    .sort((a, z) => a.date.localeCompare(z.date) || a.time.localeCompare(z.time))
    .map((b) => vendorEvent(v, b, catalog))
    .filter((x): x is VendorEvent => !!x);
}

/** 예약 하나에 연결된 업체 (자동 + 직접 지정) */
export function vendorsForBooking(b: Booking, vendors: Vendor[], catalog: Catalog): { vendor: Vendor; auto: boolean; manual: boolean }[] {
  const lines = bookingLines(b, catalog);
  return vendors
    .map((vendor) => {
      const keys = new Set(vendor.catalogKeys ?? []);
      return { vendor, auto: lines.some((l) => !!l.catalogKey && keys.has(l.catalogKey)), manual: !!b.vendorIds?.includes(vendor.id) };
    })
    .filter((x) => x.auto || x.manual);
}

export const eventTitle = (b: Booking) => b.calendarTitle || calendarName(b.eventType, b.honorees);
export const eventPlace = (b: Booking) => (b.eventType === 'catering' ? `출장 · ${b.location || '장소 미정'}` : hallName(b.hallId));

/** 카톡 · 문자 · 메일에 붙여 넣을 행사 리스트 (고객 연락처는 넣지 않고 담당 플래너 연락처만) */
export function vendorListText(v: Vendor, rows: VendorEvent[], from: ISODate, to: ISODate): string {
  const head = `[${VENUE.name}] ${v.name} 행사 리스트 (${formatDate(from, { weekday: false })}${to !== from ? ` ~ ${formatDate(to, { weekday: false })}` : ''}) · ${rows.length}건`;
  const body = rows.map((r, i) => {
    const b = r.booking;
    const lines = [`${i + 1}) ${formatDate(b.date)} ${b.time} · ${eventPlace(b)} · ${eventTitle(b)} · ${b.guests}명${b.payments.some((p) => p.kind === 'deposit') ? '' : ' (미확정)'}`];
    if (r.items.length) lines.push(`   - 항목: ${r.items.map((l) => (l.qty > 1 ? `${l.label} ${l.qty}${l.unit}` : l.label)).join(', ')}`);
    for (const d of r.details) lines.push(`   - ${d.label}: ${d.value.replace(/\n/g, ' ')}`);
    if (b.manager?.name) lines.push(`   - 담당: ${b.manager.name}${b.manager.phone ? ` ${b.manager.phone}` : ''}`);
    return lines.join('\n');
  });
  return [head, '', ...body.flatMap((x) => [x, '']), `문의: ${VENUE.name} ${VENUE.phone}`].join('\n').trim();
}

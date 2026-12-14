import { addDays, formatDate, todayKST } from '@shared/dates';
import { uid } from '@shared/ids';
import type { ISODate, Vendor } from '@shared/types';
import { eventPlace, eventTitle, FIELD_PRESET_KEYS, VENDOR_FIELDS, vendorEvents, vendorListText } from '@shared/vendors';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon } from '../../components/Icon';
import { copyText, Empty, EventBadge, PageLoading, Sheet, useToast } from '../../components/ui';
import { useAdminDoc, useBookings, useCatalog, useStore } from '../../data/hooks';
import { downloadBytes } from '../../lib/contract/generate';
import { buildXlsx, type XCell } from '../../lib/xlsx/simple';

type Preset = 'month' | 'next' | '4w' | 'custom';
const PRESETS: { id: Preset; label: string }[] = [
  { id: 'month', label: '이번 달' },
  { id: 'next', label: '다음 달' },
  { id: '4w', label: '앞으로 4주' },
];

function monthRange(today: ISODate, offset: number): [ISODate, ISODate] {
  const [y, m] = today.split('-').map(Number);
  const first = new Date(Date.UTC(y, m - 1 + offset, 1));
  const last = new Date(Date.UTC(y, m + offset, 0));
  return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)];
}

function rangeOf(p: Preset, today: ISODate): [ISODate, ISODate] {
  if (p === 'next') return monthRange(today, 1);
  if (p === '4w') return [today, addDays(today, 27)];
  return monthRange(today, 0);
}

const blank = (): Vendor => ({ id: uid('vd'), name: '', field: VENDOR_FIELDS[0], contact: '', phone: '', email: '', memo: '', catalogKeys: [] });

/**
 * 협력업체 — 업체 목록과 업체별 행사 리스트. 리스트는 엑셀 · 메일 · 카톡(텍스트 복사)으로 보낼 수 있어요.
 * 업체가 맡는 견적 항목이 들어간 행사는 자동으로, 예약 상세에서 직접 지정한 행사도 함께 들어가요.
 */
export function VendorsPage() {
  const store = useStore();
  const toast = useToast();
  const doc = useAdminDoc('vendors');
  const bookings = useBookings();
  const catalog = useCatalog();
  const today = todayKST();
  const [params, setParams] = useSearchParams();
  const [editing, setEditing] = useState<Vendor | null>(null);
  const [removing, setRemoving] = useState<Vendor | null>(null);

  const vendors = useMemo(() => doc?.list ?? [], [doc]);
  const selected = vendors.find((v) => v.id === params.get('v')) ?? vendors[0];
  const preset = (params.get('p') as Preset) || 'month';
  const [from, to] = preset === 'custom' ? [params.get('from') || today, params.get('to') || today] : rangeOf(preset, today);
  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) v === null ? p.delete(k) : p.set(k, v);
    setParams(p, { replace: true });
  };

  const rows = useMemo(() => (selected && bookings ? vendorEvents(selected, bookings, catalog, from, to) : []), [selected, bookings, catalog, from, to]);
  const counts = useMemo(() => new Map(vendors.map((v) => [v.id, bookings ? vendorEvents(v, bookings, catalog, from, to).length : 0])), [vendors, bookings, catalog, from, to]);

  async function saveList(list: Vendor[], msg: string) {
    try {
      await store.saveAdminDoc('vendors', { list });
      toast(msg);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : '저장하지 못했어요.', 'error');
      return false;
    }
  }

  async function saveVendor(v: Vendor) {
    if (!v.name.trim()) return toast('업체 이름을 적어 주세요.', 'error');
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim())) return toast('이메일 형식을 확인해 주세요.', 'error');
    const clean: Vendor = Object.fromEntries(Object.entries({ ...v, name: v.name.trim(), email: v.email?.trim() }).filter(([, x]) => x !== '' && x !== undefined)) as unknown as Vendor;
    const exists = vendors.some((x) => x.id === v.id);
    if (await saveList(exists ? vendors.map((x) => (x.id === v.id ? clean : x)) : [...vendors, clean], exists ? '업체 정보를 저장했어요.' : '업체를 추가했어요.')) {
      setEditing(null);
      set({ v: v.id });
    }
  }

  const text = selected ? vendorListText(selected, rows, from, to) : '';

  function exportXlsx() {
    if (!selected) return;
    const data: XCell[][] = [
      [`엔젤스데이 · ${selected.name} 행사 리스트 · ${formatDate(from)} ~ ${formatDate(to)}`],
      ['날짜', '시간', '장소', '행사', '인원', '맡는 항목', '세부 내용', '담당 플래너', '확정'],
      ...rows.map((r) => {
        const b = r.booking;
        return [
          formatDate(b.date),
          b.time,
          eventPlace(b),
          eventTitle(b),
          b.guests,
          r.items.map((l) => (l.qty > 1 ? `${l.label} ${l.qty}${l.unit}` : l.label)).join('\n') || (r.manual ? '직접 지정' : ''),
          r.details.map((d) => `${d.label}: ${d.value}`).join('\n'),
          [b.manager?.name, b.manager?.phone].filter(Boolean).join(' '),
          b.payments.some((p) => p.kind === 'deposit') ? '확정' : '미확정',
        ];
      }),
    ];
    downloadBytes(
      buildXlsx(selected.name.slice(0, 28), data, { widths: [16, 7, 14, 26, 6, 26, 40, 18, 7], landscape: true }),
      `엔젤스데이_${selected.name}_${from}_${to}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }

  if (!doc || !bookings) return <PageLoading />;

  return (
    <div className="admin-page">
      <div className="admin-page__head">
        <div>
          <div className="overline">PARTNERS</div>
          <h1 className="display-md">협력업체</h1>
          <p className="caption mt-8">업체가 맡는 견적 항목을 정해 두면 그 항목이 들어간 행사가 자동으로 업체 리스트에 들어가요. 리스트는 엑셀 · 메일 · 카톡으로 보낼 수 있어요.</p>
        </div>
        <button className="btn btn--primary btn--sm" onClick={() => setEditing(blank())}>
          <Icon name="plus" size={16} /> 업체 추가
        </button>
      </div>

      {vendors.length === 0 ? (
        <Empty>아직 등록된 협력업체가 없어요. ‘업체 추가’로 꽃 · 스냅 · 사회 · 떡 업체 등을 등록해 주세요.</Empty>
      ) : (
        <div className="vendor-grid">
          <aside className="card vendor-list" aria-label="업체 목록">
            {vendors.map((v) => (
              <button key={v.id} className={`vendor-list__item ${selected?.id === v.id ? 'is-active' : ''}`} onClick={() => set({ v: v.id })}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b className="text-ink">{v.name}</b>
                  <span className="caption vendor-list__field">{v.field}</span>
                </span>
                <span className={`todo__count ${counts.get(v.id) ? 'is-on' : ''}`}>{counts.get(v.id) ?? 0}</span>
              </button>
            ))}
          </aside>

          {selected && (
            <section className="card vendor-detail">
              <div className="card__head">
                <div>
                  <div className="title-md">{selected.name}</div>
                  <p className="caption">
                    {selected.field}
                    {selected.contact && ` · ${selected.contact}`}
                    {selected.phone && ` · ${selected.phone}`}
                    {selected.email && ` · ${selected.email}`}
                  </p>
                </div>
                <div className="row gap-8">
                  <button className="btn btn--ghost btn--sm" onClick={() => setEditing({ ...selected })}>
                    <Icon name="edit" size={14} /> 수정
                  </button>
                  <button className="btn btn--ghost btn--sm" onClick={() => setRemoving(selected)} aria-label="업체 삭제">
                    <Icon name="trash" size={14} />
                  </button>
                </div>
              </div>

              <div className="row wrap gap-8">
                {PRESETS.map((p) => (
                  <button key={p.id} className="chip chip--sm" aria-pressed={preset === p.id} onClick={() => set({ p: p.id, from: null, to: null })}>
                    {p.label}
                  </button>
                ))}
                <span className="ops-range">
                  <input
                    className="input input--sm"
                    type="date"
                    aria-label="시작일"
                    value={from}
                    onChange={(e) => e.target.value && set({ p: 'custom', from: e.target.value, to: e.target.value > to ? e.target.value : to })}
                  />
                  <span className="caption">~</span>
                  <input className="input input--sm" type="date" aria-label="종료일" value={to} min={from} onChange={(e) => e.target.value && set({ p: 'custom', from, to: e.target.value })} />
                </span>
              </div>

              <div className="row wrap gap-8 mt-16">
                <button className="btn btn--secondary btn--sm" disabled={!rows.length} onClick={exportXlsx}>
                  <Icon name="download" size={16} /> 엑셀
                </button>
                <button
                  className="btn btn--secondary btn--sm"
                  disabled={!rows.length}
                  onClick={async () => toast((await copyText(text)) ? '리스트를 복사했어요. 카톡 · 문자에 붙여 넣어 보내세요.' : '복사하지 못했어요.')}
                >
                  <Icon name="copy" size={16} /> 텍스트 복사 (카톡 · 문자)
                </button>
                <a
                  className={`btn btn--secondary btn--sm ${!rows.length || !selected.email ? 'is-disabled' : ''}`}
                  aria-disabled={!rows.length || !selected.email}
                  href={rows.length && selected.email ? `mailto:${encodeURIComponent(selected.email)}?subject=${encodeURIComponent(text.split('\n')[0])}&body=${encodeURIComponent(text)}` : undefined}
                  title={selected.email ? undefined : '업체 이메일을 먼저 등록해 주세요'}
                >
                  <Icon name="mail" size={16} /> 메일로 보내기
                </a>
              </div>

              {rows.length === 0 ? (
                <p className="body-sm text-muted mt-24">이 기간에 {selected.name}이(가) 맡는 행사가 없어요.</p>
              ) : (
                <ul className="vendor-events mt-16">
                  {rows.map((r) => {
                    const b = r.booking;
                    return (
                      <li key={b.id} className="vendor-events__item">
                        <div className="row wrap gap-8">
                          <b className="text-ink">
                            {formatDate(b.date)} {b.time}
                          </b>
                          <span className="ops-item__place">{eventPlace(b)}</span>
                          <EventBadge type={b.eventType} short />
                          <Link to={`/admin/bookings/${b.id}`} className="text-ink">
                            {eventTitle(b)}
                          </Link>
                          <span className="caption">{b.guests}명</span>
                          {!b.payments.some((p) => p.kind === 'deposit') && <span className="badge badge--outline">미확정</span>}
                          {r.manual && <span className="badge badge--gold">직접 지정</span>}
                        </div>
                        {r.items.length > 0 && <div className="body-sm mt-8">{r.items.map((l) => (l.qty > 1 ? `${l.label} ${l.qty}${l.unit}` : l.label)).join(' · ')}</div>}
                        {r.details.length > 0 && (
                          <dl className="ops-kv">
                            {r.details.map((d) => (
                              <div key={d.label}>
                                <dt>{d.label}</dt>
                                <dd>{d.value}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                        <div className="caption mt-8">담당 {b.manager ? `${b.manager.name} ${b.manager.phone}` : '미지정'}</div>
                      </li>
                    );
                  })}
                </ul>
              )}
              <details className="mt-16">
                <summary className="caption">보낼 텍스트 미리 보기</summary>
                <pre className="vendor-text">{text}</pre>
              </details>
            </section>
          )}
        </div>
      )}

      <VendorSheet vendor={editing} onClose={() => setEditing(null)} onSave={(v) => void saveVendor(v)} />
      <Sheet
        open={!!removing}
        onClose={() => setRemoving(null)}
        title="업체를 삭제할까요?"
        footer={
          <button
            className="btn btn--danger btn--block"
            onClick={async () => {
              if (
                removing &&
                (await saveList(
                  vendors.filter((x) => x.id !== removing.id),
                  '업체를 삭제했어요.',
                ))
              ) {
                setRemoving(null);
                set({ v: null });
              }
            }}
          >
            삭제
          </button>
        }
      >
        <p className="body-sm">‘{removing?.name}’을(를) 목록에서 지워요. 행사 기록은 그대로예요.</p>
      </Sheet>
    </div>
  );
}

function VendorSheet({ vendor, onClose, onSave }: { vendor: Vendor | null; onClose: () => void; onSave: (v: Vendor) => void }) {
  const catalog = useCatalog();
  const [v, setV] = useState<Vendor | null>(vendor);
  const [lastId, setLastId] = useState<string | undefined>(vendor?.id);
  // 다른 업체를 열면 폼을 새로 채웁니다
  if (vendor?.id !== lastId) {
    setLastId(vendor?.id);
    setV(vendor);
  }
  const groups = useMemo(() => {
    const m = new Map<string, { key: string; label: string }[]>();
    for (const it of catalog.items) if (!it.key.startsWith('hall_') && !['식사', '음료'].includes(it.category)) m.set(it.category, [...(m.get(it.category) ?? []), { key: it.key, label: it.label }]);
    return [...m.entries()];
  }, [catalog]);
  if (!v) return null;
  const keys = new Set(v.catalogKeys ?? []);
  const toggle = (k: string) => setV({ ...v, catalogKeys: keys.has(k) ? [...keys].filter((x) => x !== k) : [...keys, k] });
  const pickField = (field: string) => {
    const preset = FIELD_PRESET_KEYS[field];
    // 아직 항목을 안 골랐으면 분야에 맞는 항목을 미리 체크
    setV({ ...v, field, catalogKeys: !keys.size && preset ? catalog.items.map((i) => i.key).filter(preset) : v.catalogKeys });
  };

  return (
    <Sheet
      open={!!vendor}
      onClose={onClose}
      wide
      title={v.name ? `${v.name} 수정` : '협력업체 추가'}
      footer={
        <button className="btn btn--primary btn--block" onClick={() => onSave(v)}>
          저장
        </button>
      }
    >
      <div className="form-grid form-grid--2">
        <label className="field">
          <span className="field__label">업체 이름 *</span>
          <input className="input" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="예) 하늘꽃 플라워" />
        </label>
        <label className="field">
          <span className="field__label">분야</span>
          <select className="select" value={v.field} onChange={(e) => pickField(e.target.value)}>
            {VENDOR_FIELDS.map((f) => (
              <option key={f}>{f}</option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field__label">담당자</span>
          <input className="input" value={v.contact ?? ''} onChange={(e) => setV({ ...v, contact: e.target.value })} placeholder="예) 김꽃님 실장" />
        </label>
        <label className="field">
          <span className="field__label">연락처</span>
          <input className="input" type="tel" value={v.phone ?? ''} onChange={(e) => setV({ ...v, phone: e.target.value })} placeholder="010-0000-0000" />
        </label>
        <label className="field">
          <span className="field__label">이메일 (리스트 받을 주소)</span>
          <input className="input" type="email" value={v.email ?? ''} onChange={(e) => setV({ ...v, email: e.target.value })} />
        </label>
        <label className="field">
          <span className="field__label">메모</span>
          <input className="input" value={v.memo ?? ''} onChange={(e) => setV({ ...v, memo: e.target.value })} placeholder="예) 매주 월요일 오전에 리스트 전달" />
        </label>
      </div>
      <div className="field mt-16">
        <span className="field__label">맡는 견적 항목 — 이 항목이 들어간 행사가 자동으로 리스트에 들어가요</span>
        <div className="stack gap-12">
          {groups.map(([cat, items]) => (
            <div key={cat}>
              <div className="label">{cat}</div>
              <div className="row wrap gap-8 mt-8">
                {items.map((it) => (
                  <button key={it.key} type="button" className="chip chip--sm" aria-pressed={keys.has(it.key)} onClick={() => toggle(it.key)}>
                    {it.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

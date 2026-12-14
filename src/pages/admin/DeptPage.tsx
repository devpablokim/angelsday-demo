import { addDays, formatDate, todayKST, weekday } from '@shared/dates';
import { deptLines, deptPlace, DEPTS, headcount, type Dept } from '@shared/departments';
import { calendarName, EVENT_TYPES } from '@shared/eventTypes';
import { customerLabel } from '@shared/relations';
import { depositPaid } from '@shared/steps';
import type { Booking, ISODate } from '@shared/types';
import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Icon } from '../../components/Icon';
import { Empty, EventBadge, PageLoading } from '../../components/ui';
import { downloadBytes } from '../../lib/contract/generate';
import { buildXlsx, type XCell } from '../../lib/xlsx/simple';
import { UnitTag, useUnitBookings } from './unit';
import { weekStartOf } from './WeekSchedule';

type Preset = 'today' | 'tomorrow' | 'week' | 'next' | 'custom';

function range(p: Preset, today: ISODate): [ISODate, ISODate] {
  const mon = weekStartOf(today);
  switch (p) {
    case 'tomorrow':
      return [addDays(today, 1), addDays(today, 1)];
    case 'week':
      return [mon, addDays(mon, 6)];
    case 'next':
      return [addDays(mon, 7), addDays(mon, 13)];
    default:
      return [today, today];
  }
}

const PRESETS: { id: Preset; label: string }[] = [
  { id: 'today', label: '오늘' },
  { id: 'tomorrow', label: '내일' },
  { id: 'week', label: '이번 주' },
  { id: 'next', label: '다음 주' },
];

const title = (b: Booking) => b.calendarTitle || calendarName(b.eventType, b.honorees);

/**
 * 조리부 · 연회부 보기 — 기간 안의 행사를 부서에 필요한 정보만 날짜별로 모아 봅니다. 인쇄(A4) · 엑셀로 나눠 줄 수 있어요.
 */
export function DeptPage() {
  const all = useUnitBookings();
  const today = todayKST();
  const [params, setParams] = useSearchParams();
  const dept: Dept = params.get('dept') === 'banquet' ? 'banquet' : 'kitchen';
  const preset = (params.get('p') as Preset) || 'week';
  const [from, to] = preset === 'custom' ? [params.get('from') || today, params.get('to') || params.get('from') || today] : range(preset, today);
  const onlyConfirmed = params.get('confirmed') === '1';

  const set = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) p.delete(k);
      else p.set(k, v);
    }
    setParams(p, { replace: true });
  };

  const days = useMemo(() => {
    const list = (all ?? [])
      .filter((b) => !b.cancelledAt && b.date >= from && b.date <= to && (!onlyConfirmed || depositPaid(b)))
      .sort((a, z) => a.date.localeCompare(z.date) || a.time.localeCompare(z.time));
    const map = new Map<ISODate, Booking[]>();
    for (const b of list) map.set(b.date, [...(map.get(b.date) ?? []), b]);
    return [...map.entries()];
  }, [all, from, to, onlyConfirmed]);

  // 인쇄할 때만 A4 세로 · 관리자 메뉴 숨김
  useEffect(() => {
    const after = () => {
      document.body.classList.remove('printing-ops');
      document.getElementById('ops-page')?.remove();
    };
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('afterprint', after);
      after();
    };
  }, []);
  function print() {
    const st = document.createElement('style');
    st.id = 'ops-page';
    st.textContent = '@page { size: A4 portrait; margin: 12mm; }';
    document.head.appendChild(st);
    document.body.classList.add('printing-ops');
    window.print();
  }

  function exportXlsx() {
    const head = ['날짜', '시간', '장소', '행사', '대인', '소인', '상태', '담당', DEPTS[dept].label + ' 확인 사항'];
    const rows: XCell[][] = [[`엔젤스데이 ${DEPTS[dept].label} 행사표 · ${formatDate(from)} ~ ${formatDate(to)}`], head];
    for (const [, list] of days)
      for (const b of list) {
        const n = headcount(b);
        rows.push([
          formatDate(b.date),
          b.time,
          deptPlace(b),
          `${EVENT_TYPES[b.eventType].label} · ${title(b)}`,
          n.adults,
          n.kids,
          depositPaid(b) ? '확정' : '문의 · 견적',
          b.manager?.name ?? '',
          deptLines(b, dept)
            .map((l) => `${l.warn ? '★ ' : ''}${l.label}: ${l.value}`)
            .join('\n'),
        ]);
      }
    downloadBytes(
      buildXlsx(DEPTS[dept].label, rows, { widths: [16, 7, 14, 28, 6, 6, 9, 10, 80], landscape: true }),
      `엔젤스데이_${DEPTS[dept].label}_${from}_${to}.xlsx`,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
  }

  if (!all) return <PageLoading />;
  const total = days.reduce(
    (s, [, list]) => {
      for (const b of list) {
        const n = headcount(b);
        s.events++;
        s.adults += n.adults;
        s.kids += n.kids;
      }
      return s;
    },
    { events: 0, adults: 0, kids: 0 },
  );

  return (
    <div className="admin-page ops-page">
      <div className="admin-page__head ops-noprint">
        <div>
          <div className="overline">
            OPERATIONS <UnitTag />
          </div>
          <h1 className="display-md">조리 · 연회</h1>
          <p className="caption mt-8">부서 담당자가 기간 안의 행사를 자기 일에 필요한 정보만 모아 봐요. 인쇄하거나 엑셀로 나눠 줄 수 있어요.</p>
        </div>
        <div className="row gap-8">
          <button className="btn btn--secondary btn--sm" onClick={exportXlsx} disabled={!total.events}>
            <Icon name="download" size={16} /> 엑셀
          </button>
          <button className="btn btn--primary btn--sm" onClick={print} disabled={!total.events}>
            <Icon name="doc" size={16} /> 인쇄
          </button>
        </div>
      </div>

      <div className="ops-toolbar card ops-noprint">
        <div className="tabs" role="tablist">
          {(Object.keys(DEPTS) as Dept[]).map((d) => (
            <button key={d} className="tab" role="tab" aria-selected={dept === d} onClick={() => set({ dept: d })}>
              {DEPTS[d].label}
            </button>
          ))}
        </div>
        <p className="caption mt-8">{DEPTS[dept].desc}</p>
        <div className="row wrap gap-8 mt-12">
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
          <label className="check body-sm">
            <input type="checkbox" checked={onlyConfirmed} onChange={(e) => set({ confirmed: e.target.checked ? '1' : null })} /> 확정된 행사만
          </label>
        </div>
      </div>

      <div className="ops-print">
        <div className="ops-print__head">
          <h2 className="title-md">
            엔젤스데이 {DEPTS[dept].label} 행사표 · {formatDate(from)}
            {to !== from && ` ~ ${formatDate(to)}`}
          </h2>
          <p className="caption">
            행사 {total.events}건{dept === 'kitchen' && total.events > 0 && ` · 식수 대인 ${total.adults}명 · 소인 ${total.kids}명`}
          </p>
        </div>

        {days.length === 0 ? (
          <Empty>이 기간에는 행사가 없어요. 기간을 바꿔 보세요.</Empty>
        ) : (
          days.map(([date, list]) => {
            const n = list.reduce((s, b) => ({ a: s.a + headcount(b).adults, k: s.k + headcount(b).kids }), { a: 0, k: 0 });
            return (
              <section key={date} className="ops-day">
                <header className={`ops-day__head ${date === today ? 'is-today' : ''} ${[0, 6].includes(weekday(date)) ? 'is-weekend' : ''}`}>
                  <b>{formatDate(date)}</b>
                  <span className="caption">
                    {list.length}건{dept === 'kitchen' && ` · 대인 ${n.a} · 소인 ${n.k}`}
                  </span>
                </header>
                {list.map((b) => (
                  <DeptItem key={b.id} booking={b} dept={dept} />
                ))}
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}

function DeptItem({ booking: b, dept }: { booking: Booking; dept: Dept }) {
  const n = headcount(b);
  const lines = deptLines(b, dept);
  const confirmed = depositPaid(b);
  return (
    <article className="ops-item">
      <div className="ops-item__head">
        <span className="ops-item__time numeral">{b.time}</span>
        <span className="ops-item__place">{deptPlace(b)}</span>
        <EventBadge type={b.eventType} short />
        <b className="ops-item__title">{title(b)}</b>
        <span className={`badge ${confirmed ? 'badge--ink' : 'badge--outline'}`}>{confirmed ? '확정' : '문의 · 견적'}</span>
        <span className="grow" />
        <Link to={`/admin/bookings/${b.id}`} className="caption ops-noprint ops-item__link">
          상세 <Icon name="chevronRight" size={12} />
        </Link>
      </div>
      <div className="ops-item__meta caption">
        <b className="text-ink">
          대인 {n.adults}명{n.kids ? ` · 소인 ${n.kids}명` : ''}
        </b>
        {' · '}담당 {b.manager?.name ?? '미지정'} · 예약자 {customerLabel(b.customer)}
      </div>
      {lines.length > 0 && (
        <dl className="ops-kv">
          {lines.map((l) => (
            <div key={l.label} className={l.warn ? 'is-warn' : ''}>
              <dt>{l.label}</dt>
              <dd>{l.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}

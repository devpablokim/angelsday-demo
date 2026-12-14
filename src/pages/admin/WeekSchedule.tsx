// 관리자 캘린더 — 주 단위 일정표 (요일 × 홀). 화면 · 인쇄 · 엑셀이 같은 표를 씁니다.
import { addDays, formatDate, weekday, weekdayLabel } from '@shared/dates';
import { calendarName } from '@shared/eventTypes';
import type { Booking, CalendarEntry, HallId, ISODate } from '@shared/types';
import { hallName, HOLIDAYS, ROOM_HALLS } from '@shared/venue';
import { useEffect } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../components/Icon';
import { downloadBytes } from '../../lib/contract/generate';
import { buildXlsx, type XCell } from '../../lib/xlsx/simple';

/** 그 주의 월요일 */
export function weekStartOf(d: ISODate): ISODate {
  return addDays(d, -((weekday(d) + 6) % 7));
}

interface Col {
  key: string;
  label: string;
  hallId?: HallId;
}

interface Item {
  e: CalendarEntry;
  b?: Booking;
  time: string;
  title: string;
  meta: string;
}

function columnsFor(isCatering: boolean, hall: HallId | 'all'): Col[] {
  if (isCatering) return [{ key: 'trip', label: '출장 일정' }];
  if (hall === 'whole') return [{ key: 'whole', label: '전관 · 기타', hallId: 'whole' }];
  const rooms = hall === 'all' ? ROOM_HALLS : ROOM_HALLS.filter((h) => h === hall);
  return [...rooms.map((h) => ({ key: h, label: hallName(h), hallId: h })), { key: 'whole', label: '전관 · 기타', hallId: 'whole' }];
}

function columnOf(e: CalendarEntry, cols: Col[]): string | undefined {
  if (cols[0]?.key === 'trip') return 'trip';
  if (e.hallId && e.hallId !== 'whole') return cols.some((c) => c.key === e.hallId) ? e.hallId : undefined;
  return 'whole';
}

function toItem(e: CalendarEntry, bookings: Booking[]): Item {
  const b = e.bookingId ? bookings.find((x) => x.id === e.bookingId) : undefined;
  const title = b ? b.calendarTitle?.trim() || calendarName(b.eventType, b.honorees) : e.title;
  const meta = b
    ? [b.eventType === 'catering' && b.location, `${b.guests}명`, b.manager?.name ? `담당 ${b.manager.name}` : '담당 미지정', e.status === 'pending' && '문의중']
    : [e.status === 'pending' && '문의중', e.status === 'blocked' && '마감', e.note];
  return { e, b, time: e.time ?? '종일', title, meta: meta.filter(Boolean).join(' · ') };
}

interface Grid {
  days: ISODate[];
  cols: Col[];
  cells: Map<string, Item[]>;
  promos: Map<ISODate, CalendarEntry>;
}

function buildGrid(start: ISODate, cols: Col[], entries: CalendarEntry[], bookings: Booking[]): Grid {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const cells = new Map<string, Item[]>();
  const promos = new Map<ISODate, CalendarEntry>();
  for (const e of entries) {
    if (!days.includes(e.date)) continue;
    if (e.status === 'promo') {
      promos.set(e.date, e);
      continue;
    }
    const col = columnOf(e, cols);
    if (!col) continue;
    const k = `${e.date}|${col}`;
    cells.set(k, [...(cells.get(k) ?? []), toItem(e, bookings)]);
  }
  for (const list of cells.values()) list.sort((a, z) => a.time.localeCompare(z.time));
  return { days, cols, cells, promos };
}

const md = (d: ISODate) => `${d.slice(5, 7)}.${d.slice(8, 10)}`;
const rangeText = (days: ISODate[]) => `${formatDate(days[0])} – ${md(days[6])} (${weekdayLabel(days[6])})`;

function dayNote(d: ISODate, g: Grid): string[] {
  const p = g.promos.get(d);
  return [HOLIDAYS[d], p && `${p.title}${p.discountRate ? ` ${p.discountRate}%` : ''}`].filter(Boolean) as string[];
}

function exportXlsx(g: Grid, unitLabel: string) {
  const rows: XCell[][] = [
    [`엔젤스데이 ${unitLabel} 주간 일정표 · ${rangeText(g.days)}`],
    ['날짜', ...g.cols.map((c) => c.label)],
    ...g.days.map((d) => [
      [`${md(d)} (${weekdayLabel(d)})`, ...dayNote(d, g)].join('\n'),
      ...g.cols.map((c) => (g.cells.get(`${d}|${c.key}`) ?? []).map((it) => `${it.time} ${it.title}${it.meta ? `\n${it.meta}` : ''}`).join('\n\n')),
    ]),
  ];
  const bytes = buildXlsx('주간 일정표', rows, { widths: [14, ...g.cols.map(() => (g.cols.length > 3 ? 26 : 48))], landscape: true });
  downloadBytes(bytes, `엔젤스데이_주간일정표_${g.days[0]}.xlsx`, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
}

interface Props {
  start: ISODate;
  onStart: (d: ISODate) => void;
  today: ISODate;
  entries: CalendarEntry[];
  bookings: Booking[];
  isCatering: boolean;
  hall: HallId | 'all';
  onAdd: (date: ISODate, hallId?: HallId) => void;
  onEdit: (e: CalendarEntry) => void;
}

export function WeekSchedule({ start, onStart, today, entries, bookings, isCatering, hall, onAdd, onEdit }: Props) {
  const g = buildGrid(start, columnsFor(isCatering, hall), entries, bookings);
  const unitLabel = isCatering ? '케이터링' : '베뉴';

  // 인쇄할 때는 이 표만, 가로 A4 로
  useEffect(() => {
    const off = () => {
      document.body.classList.remove('printing-week');
      document.getElementById('wk-page')?.remove();
    };
    window.addEventListener('afterprint', off);
    return () => {
      window.removeEventListener('afterprint', off);
      off();
    };
  }, []);
  function print() {
    if (!document.getElementById('wk-page')) {
      const st = document.createElement('style');
      st.id = 'wk-page';
      st.textContent = '@page { size: A4 landscape; margin: 10mm; }';
      document.head.appendChild(st);
    }
    document.body.classList.add('printing-week');
    window.print();
  }

  return (
    <div className="card wk-card wk-print">
      <div className="wk-nav">
        <div className="row gap-8">
          <button className="mcal__arrow" onClick={() => onStart(addDays(start, -7))} aria-label="이전 주">
            <Icon name="chevronLeft" />
          </button>
          <h2 className="wk-nav__title">{rangeText(g.days)}</h2>
          <button className="mcal__arrow" onClick={() => onStart(addDays(start, 7))} aria-label="다음 주">
            <Icon name="chevronRight" />
          </button>
          {weekStartOf(today) !== start && (
            <button className="btn btn--ghost btn--sm" onClick={() => onStart(weekStartOf(today))}>
              이번 주
            </button>
          )}
        </div>
        <div className="row gap-8">
          <button className="btn btn--secondary btn--sm" onClick={print}>
            <Icon name="doc" size={16} /> 인쇄
          </button>
          <button className="btn btn--secondary btn--sm" onClick={() => exportXlsx(g, unitLabel)}>
            <Icon name="download" size={16} /> 엑셀
          </button>
        </div>
      </div>
      <h2 className="wk-print__title">
        엔젤스데이 {unitLabel} 주간 일정표 · {rangeText(g.days)}
      </h2>
      <div className="wk-scroll">
        <table className={`wk ${g.cols.length === 1 ? 'wk--single' : ''}`}>
          <thead>
            <tr>
              <th className="wk__day">날짜</th>
              {g.cols.map((c) => (
                <th key={c.key}>{c.label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.days.map((d) => {
              const w = weekday(d);
              return (
                <tr key={d} className={d === today ? 'wk__today' : ''}>
                  <th scope="row" className={`wk__day ${w === 0 || HOLIDAYS[d] ? 'wk__day--sun' : w === 6 ? 'wk__day--sat' : ''}`}>
                    <span className="numeral">{md(d)}</span> ({weekdayLabel(d)})
                    {dayNote(d, g).map((n) => (
                      <span key={n} className="wk__note">
                        {n}
                      </span>
                    ))}
                  </th>
                  {g.cols.map((c) => {
                    const items = g.cells.get(`${d}|${c.key}`) ?? [];
                    return (
                      <td key={c.key}>
                        {items.map((it) => {
                          const body = (
                            <>
                              <span className="wk-item__head">
                                <span className="numeral wk-item__time">{it.time}</span>
                                <b>{it.title}</b>
                              </span>
                              {it.meta && <span className="wk-item__meta">{it.meta}</span>}
                            </>
                          );
                          const cls = `wk-item wk-item--${it.e.status}`;
                          return it.b ? (
                            <Link key={it.e.id} to={`/admin/bookings/${it.b.id}`} className={cls}>
                              {body}
                            </Link>
                          ) : (
                            <button key={it.e.id} type="button" className={cls} onClick={() => onEdit(it.e)}>
                              {body}
                            </button>
                          );
                        })}
                        <button type="button" className="wk-add" onClick={() => onAdd(d, c.hallId)} aria-label={`${formatDate(d)} ${c.label} 일정 추가`}>
                          <Icon name="plus" size={14} />
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

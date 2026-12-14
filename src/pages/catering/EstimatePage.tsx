import { itemByKey } from '@shared/catalog';
import { addDays, formatDate, todayKST, won } from '@shared/dates';
import { headlinePlain } from '@shared/eventTypes';
import * as ops from '@shared/ops';
import { RELATION_OTHER } from '@shared/relations';
import { buildQuoteLines, CATERING_BASE_HOURS, cateringHours, lineAmount } from '@shared/quote';
import type { Booking, QuoteLine, Requirements } from '@shared/types';
import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { Icon } from '../../components/Icon';
import { RelationPicker } from '../../components/RelationPicker';
import { copyText, PageLoading, useToast } from '../../components/ui';
import { CATERING_PHONE, PROCESS } from '../../content/catering';
import { useBooking, useCatalog, useStore } from '../../data/hooks';
import { customerUrl } from '../../data/store';
import { CateringBrand } from './CateringSite';
import { SERVICE_OPTIONS } from './CateringServices';

const pad = (n: number) => String(n).padStart(2, '0');
const START_HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 06 ~ 22시
const DELIVERED = new Set(['lunchbox', 'homeparty']);
const REGIONS = [
  { value: 'metro', label: '서울 · 경기', sub: '편도 1시간 이내', key: '' },
  { value: 'far1', label: '편도 1 ~ 1.5시간', sub: '원거리 출장', key: 'cat_far1' },
  { value: 'far2', label: '편도 1.5시간 이상', sub: '원거리 출장', key: 'cat_far2' },
  { value: 'province', label: '지방', sub: '상담 후 견적', key: '' },
];
const VENUES = [
  { value: 'office', label: '사무실 · 기업' },
  { value: 'institution', label: '공공기관 · 학교 · 교회' },
  { value: 'hall', label: '컨벤션 · 행사장' },
  { value: 'outdoor', label: '야외 · 캠핑장' },
  { value: 'home', label: '자택 홈파티' },
  { value: 'etc', label: '기타' },
];
const ACCESS = [
  { value: 'elevator', label: '엘리베이터 있음' },
  { value: 'ground', label: '1층 · 지상' },
  { value: 'stairs', label: '계단으로 옮겨야 해요', key: 'cat_stairs' },
];

interface Form {
  service: string;
  guests: number;
  date: string;
  start: number;
  end: number;
  region: string;
  location: string;
  venueType: string;
  elevator: string;
  servers: number;
  buffetTables: number;
  cleaning: boolean;
  organization: string;
  eventName: string;
  name: string;
  relation: string;
  phone: string;
  email: string;
  requests: string;
  agree: boolean;
}

function toRequirements(f: Form): Requirements {
  const delivered = DELIVERED.has(f.service);
  return {
    serviceType: f.service,
    guestsAdult: f.guests,
    endTime: `${pad(f.end % 24)}:00`,
    region: f.region,
    location: f.location.trim(),
    venueType: f.venueType,
    elevator: delivered ? 'ground' : f.elevator,
    parking: true,
    setupTime: `${pad(Math.max(0, f.start - 1))}:00`,
    servers: delivered ? 0 : f.servers,
    buffetTables: delivered ? 0 : f.buffetTables,
    cleaning: delivered ? false : f.cleaning,
    tables: false,
    tents: 0,
    taxInvoice: false,
    requests: f.requests.trim(),
  };
}

/** 무료 견적 계산 — 관리자 '필요사항으로 자동 작성'과 같은 계산(buildQuoteLines)을 씁니다 */
function estimateLines(f: Form, catalog: ReturnType<typeof useCatalog>): QuoteLine[] {
  if (!f.service) return [];
  const virtual = { eventType: 'catering', time: `${pad(f.start)}:00`, guests: f.guests, requirements: toRequirements(f) } as unknown as Booking;
  return buildQuoteLines(virtual, catalog);
}

function Step({ no, title, hint, children, id }: { no: number; title: string; hint?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <fieldset className="q-block est-step" id={id}>
      <legend className="q-block__title">
        <span className="numeral">{pad(no)}</span> {title}
      </legend>
      {hint && <div className="est-hint">{hint}</div>}
      {children}
    </fieldset>
  );
}

/**
 * 무료 견적 — 서비스 · 인원 · 날짜와 시간 · 장소 · 서빙 인력 · 테이블 · 정리를 고르면 예상 금액이 바로 계산되고,
 * 신청하면 케이터링 예약(고객 전용 페이지)이 만들어져 관리자 '케이터링' 고객 관리에 들어갑니다.
 */
export function EstimatePage() {
  const [params] = useSearchParams();
  const catalog = useCatalog();
  const store = useStore();
  const toast = useToast();
  const navigate = useNavigate();
  const today = todayKST();
  const preset = SERVICE_OPTIONS.some((o) => o.value === params.get('service')) ? (params.get('service') as string) : '';
  const [f, setF] = useState<Form>({
    service: preset,
    guests: 50,
    date: '',
    start: 12,
    end: 15,
    region: 'metro',
    location: '',
    venueType: '',
    elevator: 'elevator',
    servers: 0,
    buffetTables: 0,
    cleaning: false,
    organization: '',
    eventName: '',
    name: '',
    relation: '',
    phone: '',
    email: '',
    requests: '',
    agree: false,
  });
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const [openSummary, setOpenSummary] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const delivered = DELIVERED.has(f.service);
  const minGuests = delivered ? 10 : 20;

  const lines = useMemo(() => estimateLines(f, catalog), [f, catalog]);
  const total = lines.reduce((s, l) => s + lineAmount(l), 0);
  const hours = cateringHours(`${pad(f.start)}:00`, `${pad(f.end % 24)}:00`);
  const price = (key?: string) => (key ? (itemByKey(catalog, key)?.price ?? 0) : 0);
  const serverPrice = price('staff_server');
  const tablePrice = price('cat_table');

  const errors = useMemo(() => {
    const e: Record<string, string> = {};
    if (!f.service) e.service = '케이터링 구성을 골라 주세요.';
    if (!f.guests || f.guests < minGuests) e.guests = `${minGuests}명부터 신청하실 수 있어요.`;
    if (!f.date) e.date = '행사 날짜를 골라 주세요.';
    else if (f.date <= today) e.date = '내일 이후 날짜를 골라 주세요.';
    if (!f.location.trim()) e.location = '행사 장소 주소를 적어 주세요.';
    if (!f.venueType) e.venueType = '장소 유형을 골라 주세요.';
    if (!f.organization.trim()) e.organization = '기업 · 단체명 또는 성함을 적어 주세요.';
    if (!f.name.trim()) e.name = '담당자 성함을 적어 주세요.';
    if (!/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(f.phone.trim())) e.phone = '연락 가능한 휴대폰 번호를 적어 주세요.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = '견적서를 받을 이메일을 적어 주세요.';
    if (!f.agree) e.agree = '개인정보 수집 · 이용에 동의해 주세요.';
    return e;
  }, [f, minGuests, today]);
  const err = (k: string) => (tried && errors[k] ? <span className="field__error">{errors[k]}</span> : null);

  // 시작을 바꾸면 종료는 기본 운영 시간 뒤로 (이미 더 늦으면 그대로)
  function pickStart(h: number) {
    setF((x) => ({ ...x, start: h, end: Math.min(24, x.end > h ? x.end : h + CATERING_BASE_HOURS) }));
  }

  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setTried(true);
    const first = Object.keys(errors)[0];
    if (first) {
      toast(errors[first], 'error');
      document.getElementById(`est-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    setBusy(true);
    try {
      const option = SERVICE_OPTIONS.find((o) => o.value === f.service);
      const memo = [`[무료 견적 · 케이터링 사이트] ${option?.label ?? f.service} · ${f.guests}명 · 예상 ${won(total)} (부가세 포함)`, f.requests.trim()].filter(Boolean).join('\n');
      const b = ops.createBooking({
        eventType: 'catering',
        date: f.date,
        time: `${pad(f.start)}:00`,
        guests: f.guests,
        customer: { name: f.name.trim(), phone: f.phone.trim(), email: f.email.trim(), ...(f.relation && f.relation !== RELATION_OTHER ? { relation: f.relation.trim() } : {}) },
        honoreeValues: { organization: f.organization.trim(), eventName: f.eventName.trim() || option?.label || '케이터링 행사', location: f.location.trim() },
        memo,
        source: 'web',
      });
      await store.createBooking(b);
      // 고른 내용은 필요사항으로 바로 제출 — 담당자가 같은 금액으로 견적서를 만들 수 있게
      await store.saveBooking(ops.submitRequirements(b, { ...b.requirements, ...toRequirements(f) }));
      navigate(`/estimate/done/${b.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : '신청 중 문제가 생겼어요. 잠시 후 다시 시도해 주세요.', 'error');
    } finally {
      setBusy(false);
    }
  }

  const summary = (
    <div className="est-sum">
      <div className="est-sum__head">
        <span className="overline">SUMMARY</span>
        <b className="title-md">예상 견적</b>
      </div>
      {lines.length === 0 ? (
        <p className="body-sm text-muted">케이터링 구성을 고르면 금액이 계산돼요.</p>
      ) : (
        <ul className="est-sum__lines">
          {lines.map((l) => (
            <li key={l.catalogKey ?? l.id}>
              <span>
                {l.label}
                <span className="caption">
                  {' '}
                  {l.unitPrice.toLocaleString('ko-KR')}원 × {l.qty}
                  {l.unit}
                </span>
              </span>
              <b>{lineAmount(l).toLocaleString('ko-KR')}</b>
            </li>
          ))}
        </ul>
      )}
      <div className="est-sum__total">
        <span>총 예상 금액</span>
        <b className="numeral">{won(total)}</b>
      </div>
      <p className="caption">부가세 포함 · {f.region === 'province' ? '지방 출장비는 상담 후 더해져요. · ' : ''}메뉴 구성과 현장 여건에 따라 담당자가 정식 견적서로 확정해 드려요.</p>
      <button type="submit" className="btn btn--primary btn--block btn--lg mt-12" disabled={busy}>
        {busy ? <span className="spinner" /> : <Icon name="send" size={18} />} 무료 견적 신청하기
      </button>
    </div>
  );

  return (
    <form className="est" onSubmit={submit} noValidate>
      <section className="cat-pagehead cat-pagehead--plain">
        <div className="container cat-pagehead__inner">
          <span className="overline">FREE ESTIMATE</span>
          <h1 className="display-lg">케이터링 무료 견적</h1>
          <p className="body-md text-muted">고르는 대로 예상 금액이 바로 계산돼요. 신청하시면 담당자가 확인해 정식 견적서를 고객님 전용 페이지로 보내드려요.</p>
        </div>
      </section>

      <div className="container est__grid">
        <div className="est__form">
          <Step no={1} title="케이터링 구성" id="est-service">
            <div className={`est-packs${tried && errors.service ? ' is-missing' : ''}`} role="radiogroup" aria-label="케이터링 구성">
              {SERVICE_OPTIONS.map((o) => {
                const item = o.catalogKey ? itemByKey(catalog, o.catalogKey) : undefined;
                return (
                  <button type="button" key={o.value} role="radio" aria-checked={f.service === o.value} className="option-card est-pack" onClick={() => set('service', o.value)}>
                    <span className="option-card__check" />
                    <span className="option-card__title">{o.label}</span>
                    {o.desc && <span className="option-card__desc">{o.desc}</span>}
                    {item && (
                      <span className="est-pack__price">
                        <b>{item.price.toLocaleString('ko-KR')}원</b> / 1{item.unit === '세트' ? '세트' : item.unit}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {err('service')}
          </Step>

          <Step no={2} title="인원" id="est-guests">
            <div className="row wrap gap-8 est-count">
              <label className="field est-count__input">
                <span className="sr-only">인원</span>
                <input className="input" inputMode="numeric" value={f.guests || ''} onChange={(e) => set('guests', Number(e.target.value.replace(/\D/g, '')) || 0)} />
                <span className="est-count__unit">{delivered && f.service === 'lunchbox' ? '개 (명)' : '명'}</span>
              </label>
              {[30, 50, 100, 200, 300].map((n) => (
                <button type="button" key={n} className="chip" aria-pressed={f.guests === n} onClick={() => set('guests', n)}>
                  {n}명
                </button>
              ))}
            </div>
            {err('guests')}
          </Step>

          <Step
            no={3}
            title="날짜와 시간"
            id="est-date"
            hint={
              delivered ? (
                '도시락 · 박스는 도착 희망 시각을 골라 주세요.'
              ) : (
                <>
                  기본 운영은 <b>{CATERING_BASE_HOURS}시간</b>이에요. 넘는 시간과 밤 9시 ~ 아침 9시에 걸리는 운영 · 철수 시간은 시간당 추가 비용이 있어요.
                </>
              )
            }
          >
            <div className="est-when">
              <label className="field">
                <span className="field__label">행사 날짜</span>
                <input className="input" type="date" min={addDays(today, 1)} value={f.date} onChange={(e) => set('date', e.target.value)} />
                {err('date')}
              </label>
              <label className="field">
                <span className="field__label">{delivered ? '도착 시각' : '시작'}</span>
                <select className="input" value={f.start} onChange={(e) => pickStart(Number(e.target.value))}>
                  {START_HOURS.map((h) => (
                    <option key={h} value={h}>
                      {pad(h)}:00
                    </option>
                  ))}
                </select>
              </label>
              {!delivered && (
                <label className="field">
                  <span className="field__label">종료</span>
                  <select className="input" value={f.end} onChange={(e) => set('end', Number(e.target.value))}>
                    {Array.from({ length: 24 - f.start }, (_, i) => f.start + 1 + i).map((h) => (
                      <option key={h} value={h}>
                        {h === 24 ? '24:00 (자정)' : `${pad(h)}:00`}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            {!delivered && (
              <p className="caption">
                운영 {hours.hours}시간{hours.overtime ? ` · 추가 ${hours.overtime}시간` : ''}
                {hours.night ? ` · 야간 ${hours.night}시간` : ''}
              </p>
            )}
          </Step>

          <Step no={4} title="행사 장소" id="est-location">
            <div className="est-regions" role="radiogroup" aria-label="지역">
              {REGIONS.map((r) => (
                <button type="button" key={r.value} role="radio" aria-checked={f.region === r.value} className="option-card est-region" onClick={() => set('region', r.value)}>
                  <span className="option-card__check" />
                  <span className="option-card__title">{r.label}</span>
                  <span className="option-card__desc">{r.key ? `+${price(r.key).toLocaleString('ko-KR')}원` : r.sub}</span>
                </button>
              ))}
            </div>
            <label className="field">
              <span className="field__label">주소 (층수까지)</span>
              <input className="input" value={f.location} onChange={(e) => set('location', e.target.value)} placeholder="예) 서울시 중구 세종대로 110, 서울시청 8층 다목적홀" />
              {err('location')}
            </label>
            <div className="field" id="est-venueType">
              <span className="field__label">장소 유형</span>
              <div className={`row wrap gap-8${tried && errors.venueType ? ' is-missing' : ''}`}>
                {VENUES.map((v) => (
                  <button type="button" key={v.value} className="chip" aria-pressed={f.venueType === v.value} onClick={() => set('venueType', v.value)}>
                    {v.label}
                  </button>
                ))}
              </div>
              {err('venueType')}
            </div>
            {!delivered && (
              <div className="field">
                <span className="field__label">음식 · 장비 반입 동선</span>
                <div className="row wrap gap-8">
                  {ACCESS.map((a) => (
                    <button type="button" key={a.value} className="chip" aria-pressed={f.elevator === a.value} onClick={() => set('elevator', a.value)}>
                      {a.label}
                      {a.key && <span className="caption">+{price(a.key).toLocaleString('ko-KR')}원</span>}
                    </button>
                  ))}
                </div>
                <span className="caption">엘리베이터가 작아 장비가 들어가지 않거나, 계단만 쓸 수 있는 행사장이면 계단을 골라 주세요.</span>
              </div>
            )}
          </Step>

          {!delivered && (
            <>
              <Step no={5} title="서빙 인력" hint="음식 세팅 · 철수 외에 행사 내내 머물며 음식을 정리하고 음료를 내는 인력이에요. 행사 인원 30명당 1명을 권해 드려요.">
                <div className="est-tiles" role="radiogroup" aria-label="서빙 인력">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <button type="button" key={n} role="radio" aria-checked={f.servers === n || (n === 4 && f.servers > 4)} className="option-card est-tile" onClick={() => set('servers', n)}>
                      <span className="option-card__title">{n === 0 ? '필요 없어요' : n === 4 ? '4명 이상' : `${n}명`}</span>
                      <span className="option-card__desc">{n === 0 ? '0원' : `${(serverPrice * n).toLocaleString('ko-KR')}원${n === 4 ? ' ~' : ''}`}</span>
                    </button>
                  ))}
                </div>
                {f.guests >= 60 && f.servers === 0 && (
                  <p className="caption text-gold">
                    {f.guests}명이면 서빙 인력 {Math.ceil(f.guests / 30)}명을 권해 드려요.
                  </p>
                )}
              </Step>

              <Step no={6} title="케이터링 테이블" hint="음식을 진열할 테이블이에요. 행사장에 테이블이 있으면 고르지 않으셔도 돼요.">
                <div className="est-tiles" role="radiogroup" aria-label="케이터링 테이블">
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <button type="button" key={n} role="radio" aria-checked={f.buffetTables === n} className="option-card est-tile" onClick={() => set('buffetTables', n)}>
                      <span className="option-card__title">{n === 0 ? '행사장에 있어요' : n === 5 ? '5개 이상' : `${n}개`}</span>
                      <span className="option-card__desc">{n === 0 ? '0원' : `${(tablePrice * n).toLocaleString('ko-KR')}원${n === 5 ? ' ~' : ''}`}</span>
                    </button>
                  ))}
                </div>
              </Step>

              <Step no={7} title="행사 후 정리 · 클리닝" hint="케이터링 테이블 외 행사장 테이블 정리 · 청소가 필요하면 골라 주세요.">
                <label className="check est-check">
                  <input type="checkbox" checked={f.cleaning} onChange={(e) => set('cleaning', e.target.checked)} />
                  <span>
                    행사 후 정리 · 클리닝이 필요해요 <b className="text-gold">+{price('cat_cleaning').toLocaleString('ko-KR')}원</b>
                  </span>
                </label>
              </Step>
            </>
          )}

          <Step no={delivered ? 5 : 8} title="신청자 정보">
            <div className="form-grid form-grid--2">
              <label className="field" id="est-organization">
                <span className="field__label">기업 · 단체명 (또는 성함) *</span>
                <input className="input" value={f.organization} onChange={(e) => set('organization', e.target.value)} placeholder="예) 한강테크 총무팀" />
                {err('organization')}
              </label>
              <label className="field">
                <span className="field__label">행사명</span>
                <input className="input" value={f.eventName} onChange={(e) => set('eventName', e.target.value)} placeholder="예) 2027 신년 하례식" />
              </label>
              <label className="field" id="est-name">
                <span className="field__label">담당자 성함 *</span>
                <input className="input" value={f.name} onChange={(e) => set('name', e.target.value)} autoComplete="name" />
                {err('name')}
              </label>
              <label className="field" id="est-phone">
                <span className="field__label">연락처 *</span>
                <input className="input" type="tel" inputMode="tel" value={f.phone} onChange={(e) => set('phone', e.target.value)} placeholder="010-0000-0000" autoComplete="tel" />
                {err('phone')}
              </label>
              <label className="field" id="est-email">
                <span className="field__label">이메일 * (견적서 안내)</span>
                <input className="input" type="email" value={f.email} onChange={(e) => set('email', e.target.value)} autoComplete="email" />
                {err('email')}
              </label>
              <div className="field span-2">
                <span className="field__label">신청하시는 분</span>
                <RelationPicker eventType="catering" value={f.relation} onChange={(v) => set('relation', v)} size="sm" />
              </div>
            </div>
            <label className="field">
              <span className="field__label">요청 사항</span>
              <textarea
                className="textarea"
                rows={3}
                value={f.requests}
                onChange={(e) => set('requests', e.target.value)}
                placeholder="행사 성격, 예산, 메뉴 취향, 알레르기, 세팅 희망 시각 등 무엇이든 적어 주세요."
              />
            </label>
            <label className={`check${tried && errors.agree ? ' is-missing' : ''}`} id="est-agree">
              <input type="checkbox" checked={f.agree} onChange={(e) => set('agree', e.target.checked)} />
              <span>
                개인정보 수집 · 이용에 동의합니다.{' '}
                <span className="caption">(목적: 견적 상담 · 행사 안내 / 항목: 이름 · 연락처 · 이메일 · 주소 / 보유: 상담 완료 후 3개월, 계약 시 관련 법령 기간)</span>
              </span>
            </label>
            {err('agree')}
          </Step>
        </div>

        <aside className="est__aside">{summary}</aside>
      </div>

      <div className={`est-bar${openSummary ? ' is-open' : ''}`}>
        {openSummary && <div className="est-bar__panel">{summary}</div>}
        <div className="est-bar__row">
          <button type="button" className="est-bar__toggle" onClick={() => setOpenSummary((v) => !v)} aria-expanded={openSummary}>
            <span className="caption">총 예상 금액 (부가세 포함)</span>
            <b className="numeral">{won(total)}</b>
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? <span className="spinner" /> : null} 신청하기
          </button>
        </div>
      </div>
    </form>
  );
}

/** 신청 완료 — 예약 비밀번호 · 고객 페이지 링크 · 예상 견적 */
export function EstimateDonePage() {
  const { id } = useParams();
  const b = useBooking(id);
  const catalog = useCatalog();
  const toast = useToast();
  if (b === undefined) return <PageLoading />;
  if (!b) return <p className="container section">신청 내역을 찾을 수 없어요.</p>;
  const url = customerUrl(b.id, b.eventType);
  const lines = buildQuoteLines(b, catalog);
  const total = lines.reduce((s, l) => s + lineAmount(l), 0);
  return (
    <section className="section done">
      <div className="container container--narrow">
        <div className="done__card">
          <CateringBrand height={26} />
          <span className="overline mt-24">THANK YOU</span>
          <h1 className="display-md mt-8">무료 견적 신청이 접수되었어요</h1>
          <p className="body-md text-muted mt-12">
            {headlinePlain(b.eventType, b.honorees)} · {formatDate(b.date)} {b.time} · {b.guests}명
          </p>
          <div className="est-done__total">
            <span className="caption">예상 견적 (부가세 포함)</span>
            <b className="numeral">{won(total)}</b>
            <span className="caption">담당자가 확인해 영업일 1일 안에 연락드리고, 정식 견적서를 고객님 페이지로 보내드려요.</span>
          </div>
          {b.accessCode && (
            <div className="done__code">
              <span className="label">예약 비밀번호</span>
              <span className="done__code-value">{b.accessCode}</span>
              <span className="caption">‘견적 · 예약 조회’에서 이 비밀번호로 언제든 페이지를 열 수 있어요.</span>
            </div>
          )}
          <div className="done__link">
            <span className="caption">고객님 전용 페이지 · {b.customer.email}로도 보내드렸어요</span>
            <code>{url}</code>
            <div className="row gap-8 wrap">
              <button type="button" className="btn btn--secondary btn--sm" onClick={async () => toast((await copyText(url)) ? '링크를 복사했어요' : '복사하지 못했어요')}>
                <Icon name="copy" size={16} /> 링크 복사
              </button>
            </div>
          </div>
          <ol className="done__steps">
            {PROCESS.slice(1, 4).map((s) => (
              <li key={s.no}>
                <span className="numeral">{s.no}</span>
                <span>
                  <b>{s.title}</b>
                  <br />
                  <span className="caption">{s.desc}</span>
                </span>
              </li>
            ))}
          </ol>
          <Link to={`/my/${b.id}`} className="btn btn--primary btn--lg btn--block mt-24">
            내 견적 페이지로 이동 <Icon name="arrowRight" size={18} />
          </Link>
          <p className="caption mt-12">
            급하신 상담은 <a href={`tel:${CATERING_PHONE}`}>{CATERING_PHONE}</a>로 전화 주세요.
          </p>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { Icon } from '../../components/Icon';
import { BROCHURE_URL, CATERING_PHONE, CLIENTS, clientLogo, HERO, PORTFOLIO, PROCESS, pf, SERVICES, STATS } from '../../content/catering';
import { Lightbox } from '../customer/HomePage';

/** 고객사 로고 월 — 배경을 지운 투명 PNG */
export function ClientWall({ dense }: { dense?: boolean }) {
  return (
    <ul className={`cat-clients${dense ? ' cat-clients--dense' : ''}`}>
      {CLIENTS.map((c) => (
        <li key={c.id} className="cat-clients__item">
          <img src={clientLogo(c.id)} alt={c.name} loading="lazy" />
        </li>
      ))}
    </ul>
  );
}

export function ProcessSteps() {
  return (
    <ol className="cat-process">
      {PROCESS.map((p) => (
        <li key={p.no}>
          <span className="numeral cat-process__no">{p.no}</span>
          <b className="title-sm">{p.title}</b>
          <span className="body-sm text-muted">{p.desc}</span>
        </li>
      ))}
    </ol>
  );
}

export function EstimateBand() {
  return (
    <section className="cat-band">
      <div className="container cat-band__inner">
        <div>
          <span className="overline cat-band__over">FREE ESTIMATE</span>
          <h2 className="display-md cat-band__title">
            구성과 인원만 고르면
            <br />
            예상 견적이 바로 나와요
          </h2>
          <p className="body-md cat-band__desc">
            서비스 · 인원 · 시간 · 장소 · 인력을 고르는 동안 금액이 실시간으로 계산돼요. 신청하시면 담당자가 확인해 정식 견적서를 고객님 전용 페이지로 보내드려요.
          </p>
        </div>
        <div className="row wrap gap-8">
          <Link to="/estimate" className="btn btn--gold btn--lg">
            무료 견적 받기 <Icon name="arrowRight" size={18} />
          </Link>
          <a href={`tel:${CATERING_PHONE}`} className="btn btn--on-ink btn--lg">
            <Icon name="phone" size={18} /> {CATERING_PHONE}
          </a>
        </div>
      </div>
    </section>
  );
}

export function CateringHome() {
  const [i, setI] = useState(0);
  const [lightbox, setLightbox] = useState<{ list: string[]; i: number; title: string } | null>(null);
  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % HERO.length), 6500);
    return () => clearInterval(t);
  }, []);
  const s = HERO[i];
  const works = PORTFOLIO.slice(0, 6);

  return (
    <>
      <section className="land-hero cat-hero" aria-label="엔젤스데이 케이터링">
        {HERO.map((h, k) => (
          <img key={h.image} className={`land-hero__bg${k === i ? ' is-on' : ''}`} src={h.image} alt="" fetchPriority={k === 0 ? 'high' : 'low'} />
        ))}
        <div className="land-hero__shade" />
        <div className="container land-hero__inner">
          <span className="overline land-hero__over">ANGELSDAY CATERING · MOVING CUISINE</span>
          <h1 className="land-hero__title" key={i}>
            {s.title.split('\n').map((l, k) => (
              <span key={k}>
                {k > 0 && <br />}
                {l}
              </span>
            ))}
          </h1>
          <p className="land-hero__desc">{s.desc}</p>
          <div className="row wrap gap-8 land-hero__cta">
            <Link to="/estimate" className="btn btn--gold btn--lg">
              무료 견적 받기 <Icon name="arrowRight" size={18} />
            </Link>
            <Link to="/portfolio" className="btn btn--on-ink btn--lg">
              포트폴리오 보기
            </Link>
          </div>
          <div className="land-hero__dots" role="tablist" aria-label="배경 사진">
            {HERO.map((h, k) => (
              <button key={h.image} className={k === i ? 'is-on' : ''} onClick={() => setI(k)} aria-label={`${k + 1}번 사진`} />
            ))}
          </div>
        </div>
      </section>

      <section className="land-stats">
        <div className="container land-stats__grid">
          {STATS.map(([n, l]) => (
            <div key={l} className="land-stats__item">
              <span className="numeral land-stats__num">{n}</span>
              <span className="caption">{l}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="section cat-clients-sec">
        <div className="container">
          <div className="section-head section-head--center">
            <span className="overline">OUR CLIENTS</span>
            <h2 className="display-lg">엔젤스데이 케이터링을 선택한 기업 · 기관</h2>
            <p className="body-md text-muted">국가 행사부터 기업 VIP 리셉션까지, 다시 찾아 주시는 고객사와 함께합니다.</p>
          </div>
          <ClientWall />
        </div>
      </section>

      <section className="section section--soft" id="service">
        <div className="container">
          <div className="section-head">
            <span className="overline">CATERING SERVICE</span>
            <h2 className="display-lg">행사의 격에 맞춘 네 가지 케이터링</h2>
            <p className="body-md text-muted">단순한 음식 제공을 넘어, 행사의 완성도를 결정하는 프리미엄 케이터링 파트너입니다.</p>
          </div>
          <div className="cat-services">
            {SERVICES.map((sv, k) => (
              <article key={sv.id} className="cat-service">
                <Link to={`/service#${sv.id}`} className="cat-service__media">
                  <img src={sv.image} alt={sv.title} loading="lazy" />
                </Link>
                <div className="cat-service__body">
                  <span className="cat-service__no numeral">{String(k + 1).padStart(2, '0')}</span>
                  <span className="overline">{sv.en}</span>
                  <h3 className="title-md">{sv.title}</h3>
                  <p className="body-sm text-muted">{sv.desc}</p>
                  <ul className="cat-tags">
                    {sv.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                  <Link to={`/estimate?service=${sv.serviceTypes[0]}`} className="btn btn--secondary btn--sm mt-8">
                    이 서비스로 견적 받기
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <EstimateBand />

      <section className="section">
        <div className="container">
          <div className="row between wrap gap-16 cat-head-row">
            <div className="section-head">
              <span className="overline">PORTFOLIO</span>
              <h2 className="display-lg">최근 케이터링 현장</h2>
            </div>
            <Link to="/portfolio" className="btn btn--secondary btn--sm">
              포트폴리오 전체 보기 <Icon name="arrowRight" size={16} />
            </Link>
          </div>
          <div className="cat-works">
            {works.map((w, k) => (
              <button key={w.slug} className="cat-work" onClick={() => setLightbox({ list: works.map((x) => pf(x.slug)), i: k, title: '케이터링 현장' })}>
                <span className="cat-work__media">
                  <img src={pf(w.slug, 'sm')} alt={w.alt} loading="lazy" />
                </span>
                <span className="cat-work__meta">
                  <span className="cat-work__cat">{w.category}</span>
                  <b className="cat-work__title">{w.title}</b>
                  <span className="caption">{w.place}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="section section--soft">
        <div className="container">
          <div className="section-head">
            <span className="overline">PROCESS</span>
            <h2 className="display-lg">접수부터 행사까지, 다섯 단계</h2>
            <p className="body-md text-muted">견적서 · 계약서 · 결제 · 준비 과정은 모두 고객님 전용 페이지에서 확인하실 수 있어요.</p>
          </div>
          <ProcessSteps />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="cat-contact">
            <div>
              <span className="overline">CONTACT</span>
              <h2 className="display-md mt-8">행사 상담이 필요하신가요?</h2>
              <p className="body-md text-muted mt-12">평일 오전 9시 ~ 오후 6시 전화 상담, 무료 견적은 24시간 접수해요.</p>
            </div>
            <div className="row wrap gap-8">
              <a href={`tel:${CATERING_PHONE}`} className="btn btn--primary btn--lg">
                <Icon name="phone" size={18} /> {CATERING_PHONE}
              </a>
              <a href={BROCHURE_URL} target="_blank" rel="noreferrer" className="btn btn--secondary btn--lg">
                <Icon name="download" size={18} /> 회사 소개서
              </a>
            </div>
          </div>
        </div>
      </section>

      <Lightbox state={lightbox} onChange={setLightbox} />
    </>
  );
}

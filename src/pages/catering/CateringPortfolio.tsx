import { useState } from 'react';
import { PORTFOLIO, pf, type PortfolioCategory } from '../../content/catering';
import { Lightbox } from '../customer/HomePage';
import { EstimateBand } from './CateringHome';

const CATS: ('전체' | PortfolioCategory)[] = ['전체', '기업 · 대형행사', 'VIP 리셉션', '한식 · 전통다과'];

export function CateringPortfolio() {
  const [cat, setCat] = useState<(typeof CATS)[number]>('전체');
  const [lightbox, setLightbox] = useState<{ list: string[]; i: number; title: string } | null>(null);
  const list = PORTFOLIO.filter((p) => cat === '전체' || p.category === cat);

  return (
    <>
      <section className="cat-pagehead">
        <img className="cat-pagehead__bg" src={pf('ddp')} alt="" />
        <div className="container cat-pagehead__inner">
          <span className="overline">PORTFOLIO</span>
          <h1 className="display-lg">케이터링 포트폴리오</h1>
          <p className="body-md">국가기관 · 기업 · 문화행사 현장에서 완성한 케이터링입니다.</p>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="row wrap gap-8" role="tablist" aria-label="분류">
            {CATS.map((c) => (
              <button key={c} className="chip" aria-pressed={cat === c} onClick={() => setCat(c)}>
                {c}
                <span className="caption">{c === '전체' ? PORTFOLIO.length : PORTFOLIO.filter((p) => p.category === c).length}</span>
              </button>
            ))}
          </div>
          <div className="cat-works cat-works--page mt-24">
            {list.map((w, k) => (
              <button key={w.slug} className="cat-work" onClick={() => setLightbox({ list: list.map((x) => pf(x.slug)), i: k, title: w.title })}>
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

      <EstimateBand />
      <Lightbox state={lightbox} onChange={setLightbox} />
    </>
  );
}

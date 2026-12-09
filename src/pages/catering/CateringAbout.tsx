import { Link } from 'react-router';
import { Icon } from '../../components/Icon';
import { pf, STRENGTHS } from '../../content/catering';
import { ClientWall, EstimateBand, ProcessSteps } from './CateringHome';

export function CateringAbout() {
  return (
    <>
      <section className="cat-pagehead">
        <img className="cat-pagehead__bg" src={pf('gogung')} alt="" />
        <div className="container cat-pagehead__inner">
          <span className="overline">BRAND IDENTITY</span>
          <h1 className="display-lg">“Create Your Story”</h1>
          <p className="body-md">12년의 신뢰, 수천 번의 현장으로 증명합니다.</p>
        </div>
      </section>

      <section className="section">
        <div className="container cat-about">
          <div className="cat-about__lead">
            <span className="overline">ANGELSDAY CATERING</span>
            <h2 className="display-md mt-8">
              단순한 음식 제공을 넘어
              <br />
              행사의 격과 완성도를 결정하는
              <br />
              프리미엄 케이터링 파트너
            </h2>
            <p className="body-md text-muted mt-16">국가가 선택하고, 수많은 기업과 기관이 다시 찾는 이유. 엔젤스데이의 ONE-STOP 프리미엄 케이터링은 귀하의 행사를 가장 신뢰받는 순간으로 완성합니다.</p>
            <Link to="/estimate" className="btn btn--primary mt-24">
              무료 견적 받기 <Icon name="arrowRight" size={18} />
            </Link>
          </div>
          <ol className="cat-strengths">
            {STRENGTHS.map((s, k) => (
              <li key={s.title}>
                <span className="numeral cat-strengths__no">{String(k + 1).padStart(2, '0')}</span>
                <div>
                  <h3 className="title-md">{s.title}</h3>
                  <p className="body-sm text-muted mt-4">{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section section--soft">
        <div className="container">
          <div className="section-head section-head--center">
            <span className="overline">OUR CLIENTS</span>
            <h2 className="display-lg">함께한 기업 · 기관</h2>
          </div>
          <ClientWall />
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="overline">PROCESS</span>
            <h2 className="display-lg">진행 과정</h2>
          </div>
          <ProcessSteps />
        </div>
      </section>

      <EstimateBand />
    </>
  );
}

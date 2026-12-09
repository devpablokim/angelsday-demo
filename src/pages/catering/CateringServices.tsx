import { allFields } from '@shared/eventTypes';
import { itemByKey } from '@shared/catalog';
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { Icon } from '../../components/Icon';
import { SERVICES } from '../../content/catering';
import { useCatalog } from '../../data/hooks';
import { EstimateBand, ProcessSteps } from './CateringHome';

/** 무료 견적의 '케이터링 구성' 선택지 (가격은 관리자 가격표에서) */
export const SERVICE_OPTIONS = allFields('catering').find((f) => f.key === 'serviceType')?.options ?? [];

export function CateringServices() {
  const catalog = useCatalog();
  const loc = useLocation();
  useEffect(() => {
    if (loc.hash) document.getElementById(loc.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [loc.hash]);

  return (
    <>
      <section className="cat-pagehead">
        <img className="cat-pagehead__bg" src={SERVICES[0].image} alt="" />
        <div className="container cat-pagehead__inner">
          <span className="overline">CATERING</span>
          <h1 className="display-lg">케이터링 서비스</h1>
          <p className="body-md">기업행사 · VIP 리셉션 · 한식 · 단체 도시락까지, 행사 성격에 맞춰 제안합니다.</p>
        </div>
      </section>

      {SERVICES.map((sv, k) => {
        const packs = SERVICE_OPTIONS.filter((o) => sv.serviceTypes.includes(o.value));
        return (
          <section key={sv.id} id={sv.id} className={`section${k % 2 ? ' section--soft' : ''}`}>
            <div className={`container cat-svc${k % 2 ? ' cat-svc--flip' : ''}`}>
              <div className="cat-svc__media">
                <img src={sv.image} alt={sv.title} loading="lazy" />
              </div>
              <div className="cat-svc__body">
                <span className="overline">{sv.en}</span>
                <h2 className="display-md mt-8">{sv.title}</h2>
                <p className="body-md text-muted mt-12">{sv.desc}</p>
                <ul className="cat-tags mt-16">
                  {sv.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
                <ul className="cat-packs mt-24">
                  {packs.map((o) => {
                    const item = o.catalogKey ? itemByKey(catalog, o.catalogKey) : undefined;
                    return (
                      <li key={o.value}>
                        <div>
                          <b className="title-sm">{o.label}</b>
                          {o.desc && <span className="caption">{o.desc}</span>}
                        </div>
                        {item && (
                          <span className="cat-packs__price">
                            <span className="caption">1{item.unit}</span> <b>{item.price.toLocaleString('ko-KR')}원~</b>
                          </span>
                        )}
                        <Link to={`/estimate?service=${o.value}`} className="btn btn--secondary btn--sm">
                          견적
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </div>
          </section>
        );
      })}

      <section className="section">
        <div className="container">
          <div className="section-head">
            <span className="overline">PROCESS</span>
            <h2 className="display-lg">진행 과정</h2>
          </div>
          <ProcessSteps />
          <p className="caption mt-24">
            표시 금액은 부가세 포함 1인 기준 시작가이며, 출장 · 세팅비와 인력 · 장비는 무료 견적에서 함께 계산돼요.{' '}
            <Link to="/estimate">
              무료 견적 받기 <Icon name="arrowRight" size={12} />
            </Link>
          </p>
        </div>
      </section>

      <EstimateBand />
    </>
  );
}

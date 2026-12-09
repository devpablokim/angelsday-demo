import '../../styles/catering.css';

import { VENUE } from '@shared/venue';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, Route, Routes, useLocation } from 'react-router';
import { Logo } from '../../brand/Logo';
import { Icon } from '../../components/Icon';
import { BROCHURE_URL, CATERING_FAX, CATERING_PHONE } from '../../content/catering';
import { useStore } from '../../data/hooks';
import { ENV } from '../../data/store';
import { MyEventPage } from '../customer/MyEventPage';
import { MyLookupPage } from '../customer/MyLookupPage';
import { NotFoundPage } from '../customer/NotFoundPage';
import { PaymentPage } from '../customer/PaymentPage';
import { CateringAbout } from './CateringAbout';
import { CateringHome } from './CateringHome';
import { CateringPortfolio } from './CateringPortfolio';
import { CateringServices } from './CateringServices';
import { EstimateDonePage, EstimatePage } from './EstimatePage';

const NAV = [
  { to: '/about', label: '엔젤스데이 소개', en: 'ABOUT' },
  { to: '/service', label: '케이터링', en: 'CATERING' },
  { to: '/portfolio', label: '포트폴리오', en: 'PORTFOLIO' },
  { to: '/estimate', label: '무료 견적', en: 'FREE ESTIMATE' },
  { to: '/my', label: '견적 · 예약 조회', en: 'MY EVENT' },
];

/** 엔젤스데이 로고 + CATERING — 같은 로고를 쓰되 케이터링 사이트임을 분명히 */
export function CateringBrand({ variant = 'ink', height = 30 }: { variant?: 'ink' | 'white'; height?: number }) {
  return (
    <span className={`cat-brand cat-brand--${variant}`}>
      <Logo layout="horizontal" variant={variant} height={height} showTagline={false} />
      <span className="cat-brand__rule" aria-hidden="true" />
      <span className="cat-brand__word">CATERING</span>
    </span>
  );
}

function Header() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [loc.pathname]);
  return (
    <header className="top-nav cat-nav">
      <div className="container top-nav__inner">
        <Link to="/" className="top-nav__brand" aria-label="엔젤스데이 케이터링 홈">
          <CateringBrand />
        </Link>
        <nav className="top-nav__links" aria-label="주요 메뉴">
          {NAV.slice(0, 3).map((n) => (
            <NavLink key={n.to} to={n.to}>
              {n.label}
            </NavLink>
          ))}
          <NavLink to="/my">견적 · 예약 조회</NavLink>
        </nav>
        <div className="top-nav__actions">
          <a className="cat-nav__tel hide-mobile" href={`tel:${CATERING_PHONE}`}>
            <Icon name="phone" size={16} /> {CATERING_PHONE}
          </a>
          <Link to="/estimate" className="btn btn--primary btn--sm cat-nav__cta">
            무료 견적
          </Link>
          <button className="btn btn--ghost btn--icon hide-desktop-lg" onClick={() => setOpen((v) => !v)} aria-label="메뉴" aria-expanded={open}>
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
      {open && (
        <nav className="mobile-menu" aria-label="모바일 메뉴">
          {NAV.map((n) => (
            <Link key={n.to} to={n.to}>
              {n.label}
              <span className="overline">{n.en}</span>
            </Link>
          ))}
          <div className="row gap-8 mt-24">
            <a className="btn btn--secondary grow" href={`tel:${CATERING_PHONE}`}>
              <Icon name="phone" size={18} /> 전화 상담
            </a>
            <Link className="btn btn--gold grow" to="/estimate">
              무료 견적 받기
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}

function Footer() {
  const store = useStore();
  return (
    <footer className="footer">
      <div className="container">
        <div className="footer__grid">
          <div>
            <CateringBrand variant="white" height={32} />
            <p className="mt-16">
              13년의 미식과 8,000건의 노하우.
              <br />
              기업 · 기관 · VIP 행사를 위한 프리미엄 케이터링, 엔젤스데이 케이터링.
            </p>
          </div>
          <div>
            <div className="footer__title">CUSTOMER CENTER</div>
            <p>
              TEL <a href={`tel:${CATERING_PHONE}`}>{CATERING_PHONE}</a>
              <br />
              FAX {CATERING_FAX}
              <br />
              E-MAIL <a href={`mailto:${VENUE.email}`}>{VENUE.email}</a>
            </p>
          </div>
          <div>
            <div className="footer__title">ANGELSDAY</div>
            <p>
              <a href={ENV.mainBaseUrl} target="_blank" rel="noreferrer">
                엔젤스데이 파티하우스 (김포 베뉴) →
              </a>
              <br />
              <a href={BROCHURE_URL} target="_blank" rel="noreferrer">
                회사 소개서 (PDF) →
              </a>
              <br />
              {VENUE.address}
            </p>
          </div>
        </div>
        <div className="footer__bottom">
          <span>
            상호 엔젤스데이 · 대표 {VENUE.ceo} · 사업자등록번호 {VENUE.bizNo}
          </span>
          <span>
            © {VENUE.since} 엔젤스데이 케이터링{store.mode === 'demo' ? ' · DEMO' : ''}
          </span>
        </div>
      </div>
    </footer>
  );
}

function Layout() {
  const loc = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [loc.pathname]);
  const showCta = !loc.pathname.startsWith('/estimate') && !loc.pathname.startsWith('/my');
  return (
    <div className="site cat-site">
      <Header />
      <main className="site__main">
        <Outlet />
      </main>
      <Footer />
      {showCta && (
        <Link to="/estimate" className="cat-fab">
          <Icon name="receipt" size={20} />
          <span>무료 견적</span>
        </Link>
      )}
    </div>
  );
}

/** angelsday-catering 사이트 — 케이터링 고객용 소개 · 무료 견적 · 고객 페이지 */
export default function CateringSite() {
  useEffect(() => {
    document.title = '엔젤스데이 케이터링 · 기업행사 · VIP 리셉션 · 출장뷔페';
  }, []);
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<CateringHome />} />
        <Route path="about" element={<CateringAbout />} />
        <Route path="service" element={<CateringServices />} />
        <Route path="portfolio" element={<CateringPortfolio />} />
        <Route path="estimate" element={<EstimatePage />} />
        <Route path="estimate/done/:id" element={<EstimateDonePage />} />
        <Route path="my" element={<MyLookupPage />} />
        <Route path="my/:id" element={<MyEventPage />} />
        <Route path="my/:id/pay" element={<PaymentPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

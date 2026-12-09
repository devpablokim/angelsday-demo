// 엔젤스데이 케이터링 사이트(angelsday-catering) 콘텐츠 — www.angelsdaycatering.com 의 소개·서비스·포트폴리오·고객사를 옮겼습니다.
// 사진: public/catering/portfolio/<slug>.jpg (큰 사진) · <slug>-sm.jpg (카드)
// 고객사 로고: public/catering/clients/<id>.png (흰 배경을 지운 투명 PNG) · clients/white/<id>.png (어두운 배경용 흰색)
import { VENUE } from '@shared/venue';
import { img } from './photos';

const base = import.meta.env.BASE_URL;
export const pf = (slug: string, size: 'lg' | 'sm' = 'lg') => `${base}catering/portfolio/${slug}${size === 'sm' ? '-sm' : ''}.jpg`;
export const clientLogo = (id: string, white = false) => `${base}catering/clients/${white ? 'white/' : ''}${id}.png`;

export const CATERING_PHONE = VENUE.cateringPhone;
export const CATERING_FAX = '031-986-1415';
export const BROCHURE_URL = 'https://www.angelsdaycatering.com/wp-content/uploads/엔젤스데이_회사소개서_2026_홈페이지용.pdf';

export const HERO = [
  { image: pf('iabse-incheon'), title: '13년의 미식과 8,000건의 노하우,\n실패 없는 행사를 설계합니다', desc: '기업 · 기관 · 대형 행사까지 완벽하게 책임지는 프리미엄 케이터링' },
  { image: pf('kb-lifetower'), title: 'VIP 리셉션부터\n커피 브레이크까지', desc: '의전 · 준공식 · 초청 행사 · 세미나 다과를 품격 있는 리셉션 스타일로' },
  { image: pf('gogung'), title: '국가가 선택하고\n기업이 다시 찾는 케이터링', desc: '국방부 주요 행사 · 서울 에어쇼(ADEX) · 국립고궁박물관 리셉션' },
];

export const STATS: [string, string][] = [
  ['13', '년 행사 운영 노하우'],
  ['8,000+', '건 기업 · 기관 · 공식 행사'],
  ['20–1,000', '명 규모까지 한 번에'],
  ['ONE-STOP', '메뉴 · 세팅 · 운영 · 철수'],
];

export interface CateringService {
  id: string;
  en: string;
  title: string;
  desc: string;
  points: string[];
  image: string;
  /** 무료 견적의 '케이터링 구성' 값 */
  serviceTypes: string[];
}

export const SERVICES: CateringService[] = [
  {
    id: 'corporate',
    en: 'CORPORATE & EVENT CATERING',
    title: '기업행사 · 대형행사 케이터링',
    desc: '기업행사, 창립행사, 컨퍼런스, 브랜드행사 등 규모 있는 현장에 맞춘 토탈 케이터링 서비스',
    points: ['대형 행사 중심', '식사형 · 뷔페형 중심', '운영 인력 · 세팅 · 현장 진행'],
    image: pf('arco'),
    serviceTypes: ['full'],
  },
  {
    id: 'reception',
    en: 'PREMIUM RECEPTION',
    title: 'VIP 리셉션 · 핑거푸드 · 커피브레이크',
    desc: 'VIP 의전, 준공식, 초청행사, 세미나 다과까지 품격 있는 리셉션 스타일로 제안하는 서비스',
    points: ['VIP · VVIP', '핑거푸드', '다과 · 음료 · 커피 브레이크', '소규모 고급 연출'],
    image: pf('iabse-incheon'),
    serviceTypes: ['vip', 'finger', 'coffee'],
  },
  {
    id: 'korean',
    en: 'KOREAN CATERING',
    title: '한식 케이터링 · 전통 다과',
    desc: '공식행사와 전통행사에 어울리는 정갈하고 품격 있는 한식 중심 케이터링',
    points: ['한식 뷔페', '전통 다과', '외국인 VIP 행사에도 강점'],
    image: img('events/catering-2'),
    serviceTypes: ['korean'],
  },
  {
    id: 'box',
    en: 'BOX CATERING',
    title: '프리미엄 단체 도시락',
    desc: '회의, 촬영, 외부행사, 단체식사에 맞춘 실용적이면서도 완성도 있는 도시락 서비스',
    points: ['단체 도시락', '프리미엄 도시락', '납품 · 배달형', '예산별 구성 가능'],
    image: img('places/food-5'),
    serviceTypes: ['lunchbox'],
  },
];

export const PROCESS = [
  { no: '01', title: '행사 접수', desc: '무료 견적에서 행사 정보를 남겨 주세요.' },
  { no: '02', title: '상담 및 견적서 전달', desc: '담당자가 연락드리고 견적서를 고객 페이지로 보내드려요.' },
  { no: '03', title: '견적서 조율', desc: '메뉴 · 인원 · 연출을 함께 맞춰요.' },
  { no: '04', title: '견적 확정 및 결제', desc: '계약서 확인과 예약금 결제를 페이지에서 바로.' },
  { no: '05', title: '행사 진행', desc: '세팅부터 운영 · 철수까지 엔젤스데이가 책임져요.' },
];

export const STRENGTHS = [
  { title: '독보적인 전문성', desc: '다년간 현장을 지켜온 베테랑 셰프진과 행사 전문 운영 인력이 함께하는 안정적인 케이터링 시스템' },
  { title: '검증된 수행 경험', desc: '12년간 8,000여 건에 이르는 기업 · 기관 · 공식 행사 수행으로 다양한 규모와 환경의 현장을 완수해 왔습니다.' },
  { title: '국가급 행사 레퍼런스', desc: '국방부 주요 행사, 2025 서울에어쇼(ADEX) 개막식 · 폐막식 VIP 도시락 및 케이터링, 서울랜드 페스티벌 등 대규모 · 고난도 케이터링을 안정적으로 수행했습니다.' },
];

export type PortfolioCategory = '기업 · 대형행사' | 'VIP 리셉션' | '한식 · 전통다과' | '단체 도시락';

export interface PortfolioItem {
  slug: string;
  place: string;
  title: string;
  category: PortfolioCategory;
  alt: string;
}

export const PORTFOLIO: PortfolioItem[] = [
  { slug: 'iabse-incheon', place: '인천 송도', title: 'IABSE Congress 2026 국제학술대회 VIP 리셉션', category: 'VIP 리셉션', alt: '국제학술대회 VIP 리셉션 디저트 테이블' },
  { slug: 'maru180', place: '역삼 마루180', title: 'German Startup Night in Seoul · COMEUP 2026 글로벌 네트워킹 리셉션', category: 'VIP 리셉션', alt: '마루180 네트워킹 리셉션 뷔페 라인과 좌석' },
  { slug: 'arco', place: '동대문 아르코', title: '동대문구 아르코 2026 송년의 밤 뷔페 케이터링', category: '기업 · 대형행사', alt: '아르코 송년의 밤 전체 행사장' },
  { slug: 'gogung', place: '국립고궁박물관', title: '〈만국박람회〉 개막 리셉션 150인 디저트 케이터링', category: 'VIP 리셉션', alt: '국립고궁박물관 개막 리셉션 디저트 테이블' },
  { slug: 'ddp', place: 'DDP 디자인랩', title: '하이서울기업 성과공유회 와인 페어링 VIP 리셉션', category: 'VIP 리셉션', alt: 'DDP 디자인홀 성과공유회 행사장' },
  { slug: 'seoul-cityhall', place: '서울시청', title: '임팩트페스타 2026 포럼 100인 다과 케이터링', category: 'VIP 리셉션', alt: '서울시청 포럼 다과 테이블' },
  { slug: 'samick-arthall', place: '강남 삼익아트홀', title: '한국감성색채협회 송년의 밤 VIP 리셉션 핑거푸드', category: 'VIP 리셉션', alt: '삼익아트홀 송년의 밤 연회장' },
  { slug: 'kb-lifetower', place: 'KB라이프타워', title: 'KB라이프타워 VVIP 다과 케이터링', category: 'VIP 리셉션', alt: 'KB라이프타워 VVIP 다과 테이블' },
  { slug: 'bundang-wedding', place: '분당 비오비하우스', title: '70인 프라이빗 스몰웨딩 케이터링', category: '기업 · 대형행사', alt: '야외 스몰웨딩 테이블과 플라워' },
  { slug: 'csca-opening', place: '중대범죄수사청', title: '중대범죄수사청 개청식 VIP 다과 케이터링', category: 'VIP 리셉션', alt: '개청식 VIP 다과 스탠딩 테이블' },
  { slug: 'khnp-workshop', place: '한국수력원자력', title: '한국수력원자력 워크숍 다과 케이터링', category: '기업 · 대형행사', alt: '한국수력원자력 워크숍 행사장' },
  { slug: 'try-everything', place: '서울시', title: 'Try Everything 2026 VVIP 전통 다과 케이터링', category: '한식 · 전통다과', alt: 'Try Everything 2026 개막식' },
];

export const CLIENTS: { id: string; name: string }[] = [
  { id: 'ministry-of-national-defense', name: '대한민국 국방부' },
  { id: 'seoul-adex', name: '서울 ADEX' },
  { id: 'hyundai', name: '현대' },
  { id: 'mbc', name: 'MBC' },
  { id: 'cj-cultural-foundation', name: 'CJ문화재단' },
  { id: 'paradise', name: '파라다이스' },
  { id: 'samsung-noble-county', name: '삼성노블카운티' },
  { id: 'lg-whisen', name: 'LG 휘센' },
  { id: 'db-schenker', name: 'DB쉥커' },
  { id: 'nonghyup', name: '농협중앙회' },
  { id: 'st-center', name: '과학기술컨벤션센터' },
  { id: 'honor-society', name: '사랑의열매 아너소사이어티' },
  { id: 'gimpo-city-council', name: '김포시의회' },
  { id: 'seoul-land', name: '서울랜드' },
];

export const FAQ = [
  { q: '견적은 얼마나 걸려요?', a: '무료 견적을 남겨 주시면 영업일 1일 안에 담당자가 연락드리고, 견적서를 고객님 전용 페이지로 보내드려요.' },
  { q: '최소 인원이 있나요?', a: '케이터링은 20명부터, 단체 도시락은 10개부터 준비해 드려요. 소규모 행사도 상담해 주세요.' },
  { q: '지방 행사도 가능한가요?', a: '서울 · 경기 외 지역은 거리에 따라 출장비가 더해지고, 지방 행사는 일정과 동선을 확인한 뒤 견적을 드려요.' },
  { q: '세금계산서 발행이 되나요?', a: '네. 견적 신청 때 사업자 정보를 남겨 주시면 행사 후 세금계산서를 발행해 드려요.' },
];

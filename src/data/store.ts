import { VENUE } from '@shared/venue';
import type { AdminDocs, Booking, CalendarEntry, Catalog, PaymentMethod } from '@shared/types';

export type Unsubscribe = () => void;

export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface AdminUser {
  email: string;
  name: string;
}

/**
 * 화면은 이 인터페이스만 사용합니다.
 * - demoStore: 브라우저 localStorage 에 저장 (Firebase 없이 바로 체험)
 * - firebaseStore: Firestore · Auth · Cloud Functions
 */
export interface DataStore {
  mode: 'demo' | 'firebase';

  // 구독 (실시간)
  listenBooking(id: string, cb: (b: Booking | null) => void): Unsubscribe;
  listenBookings(cb: (list: Booking[]) => void): Unsubscribe; // 관리자 전용
  listenCalendar(cb: (entries: CalendarEntry[]) => void): Unsubscribe; // 공개 일정 (개인정보 없음)
  listenAdminCalendar(cb: (entries: CalendarEntry[]) => void): Unsubscribe; // 관리자 수동 일정 (프로모션·외부 예약·휴무)
  listenCatalog(cb: (c: Catalog) => void): Unsubscribe;
  listenEmailRules(cb: (enabled: Record<string, boolean>) => void): Unsubscribe;
  /** 관리자 전용 문서 — 직원 알림 메일 · 협력업체 목록 */
  listenAdminDoc<K extends keyof AdminDocs>(name: K, cb: (d: AdminDocs[K]) => void): Unsubscribe;

  /** 예약 비밀번호 → 예약 ID (없으면 null) */
  findBookingByCode(code: string): Promise<string | null>;

  // 쓰기
  createBooking(b: Booking): Promise<void>;
  saveBooking(b: Booking): Promise<void>;
  saveCalendarEntry(e: CalendarEntry): Promise<void>;
  deleteCalendarEntry(id: string): Promise<void>;
  saveCatalog(c: Catalog): Promise<void>;
  saveEmailRules(enabled: Record<string, boolean>): Promise<void>;
  saveAdminDoc<K extends keyof AdminDocs>(name: K, d: AdminDocs[K]): Promise<void>;

  // 서버 동작
  payDeposit(bookingId: string, method: PaymentMethod): Promise<void>;
  chat(bookingId: string | undefined, history: ChatTurn[]): Promise<string>;
  sendEmailNow(bookingId: string, ruleId: string): Promise<void>;
  runEmailScheduler(): Promise<number>;
  uploadPhoto(bookingId: string, file: File): Promise<string>;
  /** 행사 자료 올리기 (고객 · 관리자) — Storage 경로(bookings/{id}/uploads/…)를 돌려줍니다 */
  uploadFile(bookingId: string, file: File, onProgress?: (ratio: number) => void): Promise<string>;
  /** 올린 자료 내려받기 주소 */
  fileUrl(path: string): Promise<string>;
  deleteFile(path: string): Promise<void>;

  // 관리자 인증
  onAdminChange(cb: (u: AdminUser | null) => void): Unsubscribe;
  adminSignIn(email: string, password: string): Promise<void>;
  adminSignOut(): Promise<void>;

  resetDemo?(): void;
}

export const ENV = {
  mode: (import.meta.env.VITE_DATA_MODE as 'demo' | 'firebase' | undefined) ?? 'demo',
  adminPasscode: (import.meta.env.VITE_ADMIN_DEMO_PASSCODE as string | undefined) ?? 'angels2026',
  kakaoUrl: (import.meta.env.VITE_KAKAO_CHANNEL_URL as string | undefined) ?? 'https://pf.kakao.com/',
  publicBaseUrl: (import.meta.env.VITE_PUBLIC_BASE_URL as string | undefined) || (typeof location !== 'undefined' ? location.origin + import.meta.env.BASE_URL.replace(/\/$/, '') : ''),
  hashRouter: import.meta.env.MODE === 'preview',
  designSystemUrl: (import.meta.env.VITE_DESIGN_SYSTEM_URL as string | undefined) || undefined,
  /** 데모 모드에서 방문자 본인에게 실제 안내 메일을 요청하는 Firestore REST 주소 (루넬 데모 빌드만 — .env.lunelle) */
  demoMailUrl: (import.meta.env.VITE_DEMO_MAIL_URL as string | undefined) || undefined,
  /** 어떤 사이트로 빌드했는지 — main: angelsday(베뉴·관리자), catering: angelsday-catering(케이터링 고객 사이트) */
  site: (import.meta.env.VITE_SITE as 'main' | 'catering' | undefined) ?? 'main',
  /** 케이터링 고객 사이트 주소 — 실데이터(firebase) 빌드에서 케이터링 고객 링크를 이 주소로 보냅니다 */
  cateringBaseUrl: (import.meta.env.VITE_CATERING_BASE_URL as string | undefined) || undefined,
  /** 베뉴 사이트 주소 (케이터링 사이트의 '엔젤스데이 파티하우스' 링크) */
  mainBaseUrl: (import.meta.env.VITE_MAIN_BASE_URL as string | undefined) || 'https://angelsday.web.app',
};

/** 고객 관리 페이지 절대 URL — 케이터링 행사는 케이터링 사이트의 고객 페이지로 (주소가 설정된 경우) */
export function customerUrl(id: string, eventType?: string): string {
  if (ENV.hashRouter) return `${location.origin}${location.pathname}#/my/${id}`;
  if (eventType === 'catering' && ENV.site !== 'catering' && ENV.cateringBaseUrl) return `${ENV.cateringBaseUrl.replace(/\/$/, '')}/my/${id}`;
  return `${ENV.publicBaseUrl.replace(/\/$/, '')}/my/${id}`;
}

/** 고객 안내 전화번호 — 케이터링 사이트와 케이터링 예약은 케이터링 대표번호로 */
export function contactPhone(eventType?: string): string {
  return ENV.site === 'catering' || eventType === 'catering' ? VENUE.cateringPhone : VENUE.phone;
}

// 엔젤스데이 도메인 모델 — 웹(Vite)과 Cloud Functions 가 함께 사용합니다.

export type EventType = 'wedding' | 'dol' | 'birthday' | 'corporate' | 'catering';
export type HallId = 'lovely' | 'aloha' | 'bellita' | 'sia' | 'whole';
export type StepNo = 1 | 2 | 3 | 4 | 5 | 6;
export type ISODate = string; // 'YYYY-MM-DD'
export type ISODateTime = string; // new Date().toISOString()

export interface Customer {
  name: string;
  phone: string;
  email: string;
  /** 예약하신 분과 행사 주인공의 관계 (신부 · 엄마 · 자녀 · 행사 담당자 …) */
  relation?: string;
}

/** 헤드라인(“OOO님과 OOO님의 행복한 웨딩까지”)에 쓰이는 주인공 정보 */
export interface Honorees {
  primary: string; // 신랑 / 아기 / 주인공 / 회사 / 단체
  secondary?: string; // 신부
  detail?: string; // 칠순·첫돌·송년회 등 행사명
}

export type FieldValue = string | number | boolean | string[];
export type Requirements = Record<string, FieldValue>;

export interface QuoteLine {
  id: string;
  category: string;
  label: string;
  unitPrice: number;
  qty: number;
  unit: string;
  note?: string;
  catalogKey?: string;
}

export interface Quote {
  version: number;
  lines: QuoteLine[];
  discountRate: number; // %
  discountLabel?: string;
  extraDiscount: number; // 원 단위 추가 할인
  depositRate: number; // %
  validUntil: ISODate;
  memo?: string;
  status: 'draft' | 'sent' | 'accepted';
  sentAt?: ISODateTime;
  acceptedAt?: ISODateTime;
  updatedAt: ISODateTime;
}

export type PaymentMethod = 'card' | 'transfer' | 'kakaopay' | 'onsite';

export interface Payment {
  id: string;
  kind: 'deposit' | 'balance';
  amount: number;
  method: PaymentMethod;
  paidAt: ISODateTime;
  receiptNo: string;
  memo?: string;
}

export type TaskStatus = 'todo' | 'doing' | 'done';

/** 엔젤스데이가 행사 전까지 준비하는 항목 */
export interface PrepTask {
  id: string;
  title: string;
  owner: string; // 담당 (플래너, 주방, 플라워 …)
  dueDate: ISODate;
  status: TaskStatus;
  note?: string;
  visibleToCustomer: boolean;
  updatedAt?: ISODateTime;
}

/** 체크리스트 항목 성격 — 홀과 관련해 고객이 확인할 것(confirm) · 행사 준비를 위해 보내 주실 것(prepare) */
export type ChecklistKind = 'confirm' | 'prepare';

/** 고객이 준비해야 하는 체크리스트 */
export interface ChecklistItem {
  id: string;
  title: string;
  description?: string;
  kind?: ChecklistKind;
  dueDate: ISODate;
  done: boolean;
  doneAt?: ISODateTime;
  addedBy: 'template' | 'admin' | 'customer';
}

export type Actor = 'customer' | 'admin' | 'system';

export interface TimelineEntry {
  id: string;
  at: ISODateTime;
  actor: Actor;
  type: string;
  message: string;
  internal?: boolean; // true 면 관리자에게만 표시
}

export interface AdjustRequest {
  id: string;
  at: ISODateTime;
  message: string;
  status: 'open' | 'resolved';
  reply?: string;
  repliedAt?: ISODateTime;
}

export interface EmailLog {
  id: string;
  ruleId: string;
  subject: string;
  to: string;
  scheduledFor: ISODateTime;
  sentAt: ISODateTime;
  status: 'sent' | 'failed';
}

/** 고객이 무통장입금 후 남기는 입금 알림 — 관리자가 입금을 확인하면 예약금 결제로 등록합니다 */
export interface TransferNotice {
  depositor: string;
  amount: number;
  at: ISODateTime;
}

/** 행사 사진·영상. version 이 없으면 보정본으로 봅니다. */
export interface Photo {
  id: string;
  url: string;
  caption?: string;
  kind?: 'photo' | 'video';
  version?: 'edited' | 'original';
  /** 영상 미리보기 이미지 */
  poster?: string;
}

/** 사진·영상 수정 요청 */
export interface RevisionRequest {
  id: string;
  at: ISODateTime;
  mediaIds: string[];
  message: string;
  status: 'open' | 'done';
  reply?: string;
  repliedAt?: ISODateTime;
}

/** 예약 정보 변경 한 칸 — 변경 전 → 후 (보이는 글자 그대로) */
export interface ChangeItem {
  key: string;
  label: string;
  before: string;
  after: string;
}

/** 예약 정보 변경 내역 한 건 — 누가(로그인한 담당자 · 고객) 언제 왜 무엇을 바꿨는지 */
export interface ChangeRecord {
  id: string;
  at: ISODateTime;
  by: 'admin' | 'customer';
  /** 바꾼 사람 — 관리자는 로그인한 담당자 이름, 고객은 예약자 이름 */
  who: string;
  reason?: string;
  items: ChangeItem[];
}

/** 고객 취소 요청 — 고객은 요청만 하고, 실제 취소는 관리자가 처리합니다 */
export interface CancelRequest {
  id: string;
  at: ISODateTime;
  reason: string;
  status: 'open' | 'done' | 'declined';
  /** 관리자 답변 (철회 · 상담 내용 등) */
  reply?: string;
  handledAt?: ISODateTime;
  handledBy?: string;
}

/** 고객 · 관리자가 올린 행사 자료 (식순 · 사진 · 영상 · 명단 · 도면 등). 파일은 Storage bookings/{id}/uploads/ 에 있습니다. */
export interface UploadedFile {
  id: string;
  at: ISODateTime;
  by: 'customer' | 'admin';
  name: string;
  /** Storage 경로 */
  path: string;
  size: number;
  type: string;
  note?: string;
  /** 체크리스트 항목과 연결 (예: ‘식전 영상 파일 보내기’) */
  checklistId?: string;
  /** 관리자가 지운 자료 — 기록만 남기고 파일은 지웁니다 */
  removedAt?: ISODateTime;
}

/** 협력업체 (꽃 · 스냅 · 사회 · 영상 · 떡 · 렌탈 …) */
export interface Vendor {
  id: string;
  name: string;
  /** 분야 */
  field: string;
  contact?: string;
  phone?: string;
  email?: string;
  memo?: string;
  /** 이 견적 항목(catalogKey)이 들어간 행사는 자동으로 이 업체 리스트에 들어갑니다 */
  catalogKeys?: string[];
}

/** 직원 알림 메일 — 고객이 취소 요청 · 자료 업로드 · 인원 변경을 하면 이 주소로 알립니다 (관리자 전용 문서) */
export interface NotifySettings {
  emails: string[];
  onCancel: boolean;
  onUpload: boolean;
  onChange: boolean;
}

/** 관리자만 읽고 쓰는 설정 문서 (Firestore adminData/{name}) */
export interface AdminDocs {
  notify: NotifySettings;
  vendors: { list: Vendor[] };
}

/** 계약서 양식 — 엔젤스데이 엑셀 계약서 4종 (public/contracts/*.xlsx) */
export type ContractTemplateId = 'dol' | 'birthday' | 'wedding' | 'banquet';

/** 발행된 계약서 한 판. 값은 양식의 칸(key)별 글자이며, 발행 뒤에는 바꾸지 않습니다. */
export interface ContractVersion {
  version: number;
  templateId: ContractTemplateId;
  values: Record<string, string>;
  issuedAt: ISODateTime;
  issuedBy: string;
  /** 고객이 '계약 내용을 확인했어요'를 누른 시각 */
  confirmedAt?: ISODateTime;
}

export type ChangeChannel = 'phone' | 'kakao' | 'sms' | 'email' | 'visit';

/** 계약 변경 기록 — 지우거나 고칠 수 없고, 정정은 새 기록으로만 남깁니다. */
export interface ContractChange {
  id: string;
  /** 변경 일시 */
  at: ISODateTime;
  /** 이 변경으로 발행된 계약서 판 */
  version: number;
  items: { key: string; label: string; before: string; after: string }[];
  /** 요청자 (고객측 이름·연락처) */
  requester: string;
  channel: ChangeChannel;
  /** 접수·수정한 직원 */
  staff: string;
  /** 금액 변동 (원, 추가금 +, 환불 -) */
  amountDelta: number;
  settlement: 'none' | 'extra' | 'refund';
  /** 변경 사유 */
  memo: string;
}

/** 계약 취소 · 취소 철회 기록 — 뒤에 추가만 합니다. 마지막 기록이 'cancel' 이면 취소된 계약입니다. */
export interface ContractCancellation {
  id: string;
  at: ISODateTime;
  kind: 'cancel' | 'restore';
  /** 요청자 (고객측 이름·연락처) */
  requester: string;
  channel: ChangeChannel;
  /** 처리한 직원 */
  staff: string;
  /** 취소 · 철회 사유 */
  reason: string;
  /** 위약금 (원) — 취소일 때 */
  penalty: number;
  /** 고객에게 돌려줄 금액 (원) — 취소일 때 */
  refund: number;
  /** 위약금 계산에 적용한 규정 */
  rule?: string;
  /** 예약도 함께 취소 · 복구했는지 */
  withBooking: boolean;
}

export interface BookingContract {
  versions: ContractVersion[];
  changes: ContractChange[];
  cancellations?: ContractCancellation[];
}

export interface ScheduleItem {
  time: string;
  title: string;
}

export interface Booking {
  id: string; // 고객 관리 URL 토큰을 겸합니다 (추측 불가능한 난수)
  /** 예약 비밀번호 — 고객이 ‘내 행사 조회’에 입력하면 이 페이지가 열립니다 (예: K7MP-2QXR) */
  accessCode?: string;
  eventType: EventType;
  date: ISODate;
  time: string; // 'HH:mm'
  hallId?: HallId; // 출장 케이터링은 없음
  location?: string; // 출장 케이터링 행사 장소
  guests: number;
  customer: Customer;
  honorees: Honorees;
  /** 공개 캘린더에 표시할 행사명 (비우면 ‘김진명&이진향 웨딩’처럼 자동 생성) */
  calendarTitle?: string;
  inquiryMemo?: string;
  source: 'web' | 'phone' | 'kakao' | 'walkin';

  requirements: Requirements;
  requirementsSubmittedAt?: ISODateTime;

  quote?: Quote;
  adjustRequests: AdjustRequest[];
  /** 무통장입금 알림 (고객이 ‘입금했어요’를 누른 기록) */
  transferNotice?: TransferNotice;
  payments: Payment[];

  prepStartedAt?: ISODateTime;
  prepTasks: PrepTask[];
  checklist: ChecklistItem[];
  daySchedule: ScheduleItem[];

  photos: Photo[];
  photoAlbumUrl?: string;
  photosReleasedAt?: ISODateTime;
  revisionRequests?: RevisionRequest[];

  /** 계약서 (판별 보관 · 변경 기록) */
  contract?: BookingContract;

  /** 예약 정보 변경 내역 (뒤에 추가만) */
  changeLog?: ChangeRecord[];
  /** 고객 취소 요청 */
  cancelRequests?: CancelRequest[];
  /** 고객 · 관리자가 올린 자료 */
  uploads?: UploadedFile[];
  /** 이 행사에 함께하는 협력업체 (자동 연결 외에 직접 지정한 업체) */
  vendorIds?: string[];

  timeline: TimelineEntry[];
  emails: EmailLog[];

  manager?: { name: string; phone: string };
  adminMemo?: string;
  cancelledAt?: ISODateTime;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export type CalendarStatus = 'confirmed' | 'pending' | 'promo' | 'blocked';

/** 고객용 캘린더에 공개되는 일정 (개인정보 없이 행사 종류/홀/상태만) */
export interface CalendarEntry {
  id: string;
  date: ISODate;
  time?: string;
  hallId?: HallId;
  title: string;
  eventType?: EventType;
  status: CalendarStatus;
  discountRate?: number; // 프로모션일 할인율
  bookingId?: string;
  note?: string;
}

export interface CatalogItem {
  key: string;
  category: string;
  label: string;
  price: number;
  unit: string;
  /** 인원 기준 수량 자동 계산 (1 = 1인당 1개, 4 = 4인당 1세트) */
  peoplePerUnit?: number;
  /** 'adults' 면 성인 인원 기준, 기본은 전체 인원 */
  basis?: 'adults' | 'all';
  desc?: string;
  eventTypes?: EventType[];
}

export interface DiscountPreset {
  id: string;
  label: string;
  rate: number;
}

export interface Catalog {
  items: CatalogItem[];
  hallRental: Record<HallId, number>;
  discountPresets: DiscountPreset[];
  defaultDepositRate: number;
  quoteValidDays: number;
  updatedAt: ISODateTime;
}

export interface EmailRuleState {
  enabled: Record<string, boolean>;
}

import { addDays, diffDays, todayKST } from './dates';
import { uid } from './ids';
import type { Booking, ChecklistItem, ChecklistKind, EventType, PrepTask, ScheduleItem } from './types';

/** 예약 내용(요청서 선택 · 견적 항목)에 따라 넣을지 정하는 조건 */
type When = (b: Booking) => boolean;

interface TaskTpl {
  title: string;
  owner: string;
  daysBefore: number;
  visible?: boolean;
  when?: When;
}
interface CheckTpl {
  title: string;
  description?: string;
  daysBefore: number;
  kind: ChecklistKind;
  when?: When;
}

export const CHECKLIST_KIND_LABEL: Record<ChecklistKind, string> = { confirm: '확인', prepare: '준비' };

function picked(b: Booking, key: string): boolean {
  const v = b.requirements?.[key];
  if (Array.isArray(v)) return v.length > 0;
  return v !== undefined && v !== false && v !== '' && v !== 'none' && v !== 0;
}
const inQuote = (b: Booking, keys: string[]) => !!b.quote?.lines.some((l) => !!l.catalogKey && keys.includes(l.catalogKey));
/** 요청서에서 골랐거나 견적에 해당 항목이 있으면 */
const has =
  (key: string, ...catalogKeys: string[]): When =>
  (b) =>
    picked(b, key) || inQuote(b, catalogKeys);
/** 요청서를 받았고 해당 항목을 고르지 않았으면 (예: 지인 사회) */
const notPicked =
  (key: string, ...catalogKeys: string[]): When =>
  (b) =>
    !!b.requirementsSubmittedAt && !has(key, ...catalogKeys)(b);
const is =
  (key: string, value: string, ...catalogKeys: string[]): When =>
  (b) => {
    const v = b.requirements?.[key];
    return (Array.isArray(v) ? v.includes(value) : v === value) || inQuote(b, catalogKeys);
  };
const any =
  (...ws: When[]): When =>
  (b) =>
    ws.some((w) => w(b));

const COMMON_TASKS: TaskTpl[] = [
  { title: '담당 플래너 배정 및 예약 확정 안내', owner: '플래너', daysBefore: 120 },
  { title: '최종 인원 반영 · 식자재 발주', owner: '주방', daysBefore: 5 },
  { title: '큐시트 확정 및 현장 스태프 브리핑', owner: '플래너', daysBefore: 2 },
  { title: '홀 세팅 · 리허설', owner: '현장팀', daysBefore: 0 },
];

const VIDEO_PLAY = is('video', 'play', 'av_video_play');
const VIDEO_MAKE = is('video', 'make', 'av_video_make');

const TASKS: Record<EventType, TaskTpl[]> = {
  wedding: [
    { title: '홀 레이아웃 · 하객 동선 설계', owner: '플래너', daysBefore: 60 },
    { title: '꽃장식 디자인 시안 공유', owner: '플라워', daysBefore: 45 },
    { title: '메뉴 시식 일정 안내 · 진행', owner: '주방', daysBefore: 40, when: has('tasting') },
    { title: '스냅 작가 배정 · 촬영 콘셉트 확인', owner: '촬영', daysBefore: 30, when: any(has('snap', 'photo_wed_basic', 'photo_wed_premium'), has('weddingVideo', 'photo_wed_video')) },
    { title: '사회 · 축가 · 주례 섭외 확정', owner: '플래너', daysBefore: 21, when: any(has('mc', 'mc'), has('singer', 'singer'), is('officiant', 'pro', 'officiant')) },
    { title: '식전 영상 제작 · 시안 공유', owner: '음향', daysBefore: 14, when: VIDEO_MAKE },
    { title: '폐백실 · 폐백 음식 준비', owner: '플래너', daysBefore: 7, when: is('ceremonyParts', 'paebaek', 'wed_paebaek') },
    { title: '식순 · BGM · 식전 영상 테스트', owner: '음향', daysBefore: 7, when: any(VIDEO_PLAY, VIDEO_MAKE) },
    { title: '식순 · BGM 테스트', owner: '음향', daysBefore: 7, when: (b) => !VIDEO_PLAY(b) && !VIDEO_MAKE(b) },
    { title: '웨딩 케이크 · 답례품 제작 확정', owner: '주방', daysBefore: 7, when: any(has('cake', 'wed_cake'), has('gifts', 'gift_ricecake', 'gift_cookie')) },
    { title: '생화 입고 · 플라워 연출 세팅', owner: '플라워', daysBefore: 1 },
  ],
  dol: [
    { title: '돌상 스타일 · 테마 컬러 시안 공유', owner: '플래너', daysBefore: 30 },
    { title: '돌스냅 작가 배정', owner: '촬영', daysBefore: 14, when: has('snap', 'photo_dol', 'photo_dol_video') },
    { title: '성장 영상 제작 · 시안 공유', owner: '음향', daysBefore: 10, when: VIDEO_MAKE },
    { title: '성장 영상 파일 수령 · 상영 테스트', owner: '음향', daysBefore: 7, when: VIDEO_PLAY },
    { title: '돌잡이 소품 · 포토존 준비', owner: '플래너', daysBefore: 3 },
    { title: '돌상 · 생화 세팅', owner: '플라워', daysBefore: 0 },
  ],
  birthday: [
    { title: '상차림 구성 확정', owner: '플래너', daysBefore: 21 },
    { title: '축하 현수막 시안 공유', owner: '디자인', daysBefore: 14, when: has('banner', 'deco_banner') },
    { title: '공연팀 · 사회자 섭외 확정', owner: '플래너', daysBefore: 14, when: any(has('mc', 'mc'), has('performance', 'perf_gugak', 'perf_band')) },
    { title: '스냅 · 원판 촬영 작가 배정', owner: '촬영', daysBefore: 14, when: any(has('snap', 'photo_event'), has('familyPhoto', 'photo_family')) },
    { title: '어르신 맞춤 메뉴 구성 확인', owner: '주방', daysBefore: 10, when: has('softMenu') },
    { title: '가족 영상 상영 테스트', owner: '음향', daysBefore: 3, when: any(VIDEO_PLAY, VIDEO_MAKE) },
  ],
  corporate: [
    { title: '행사 큐시트 · 좌석 배치도 공유', owner: '플래너', daysBefore: 21 },
    { title: '현수막 · 포토월 시안 공유', owner: '디자인', daysBefore: 14, when: has('deco', 'deco_banner', 'deco_photowall') },
    { title: 'MC · 공연 섭외 확정', owner: '플래너', daysBefore: 14, when: any(has('mc', 'mc'), has('performance', 'perf_gugak', 'perf_band')) },
    { title: '음향 · 영상 장비 리허설 일정 확정', owner: '음향', daysBefore: 10, when: has('av', 'av_projector', 'av_sound', 'av_stage') },
    { title: '주류 · 음료 발주', owner: '주방', daysBefore: 5 },
    { title: '세금계산서 · 정산 서류 준비', owner: '경영지원', daysBefore: 1, when: has('taxInvoice') },
  ],
  catering: [
    { title: '현장 답사 · 반입 동선 확인', owner: '케이터링팀', daysBefore: 14 },
    { title: '메뉴 구성 확정 · 알레르기 확인', owner: '주방', daysBefore: 10 },
    { title: '장비 · 차량 · 인력 배차', owner: '케이터링팀', daysBefore: 3 },
    { title: '현장 세팅 · 운영', owner: '케이터링팀', daysBefore: 0 },
  ],
};

/**
 * 고객 체크리스트 — 엔젤스데이 홀(행사)과 관련된 것만 넣습니다.
 * 확인(confirm): 홀과 정해야 하는 것 · 준비(prepare): 행사 준비를 위해 엔젤스데이에 보내 주실 것.
 * 스드메 · 청첩장 · 의상처럼 홀과 무관한 개인 준비는 넣지 않습니다.
 */
const COMMON_CHECKS: CheckTpl[] = [
  { kind: 'confirm', title: '최종 참석 인원 확정해 알려주기', description: '보증 인원 기준으로 식자재가 준비돼요. D-7까지 알려주세요.', daysBefore: 7 },
  { kind: 'prepare', title: '잔금 결제 수단 준비', description: '잔금은 행사 당일 현장에서 카드·계좌이체로 결제해요.', daysBefore: 1 },
];

const CHECKS: Record<EventType, CheckTpl[]> = {
  wedding: [
    { kind: 'confirm', title: '꽃장식 시안 확인 · 컬러 톤 확정', description: '플라워팀이 보내 드린 시안을 보고 의견을 알려주세요.', daysBefore: 40 },
    { kind: 'confirm', title: '메뉴 시식 방문 (2인)', description: '시식 날짜는 담당 플래너와 맞춰요.', daysBefore: 40, when: has('tasting') },
    { kind: 'confirm', title: '식순 · 원하는 연출 알려주기', description: '입장 방식, 축가, 특별한 순서가 있다면 알려주세요.', daysBefore: 30 },
    { kind: 'prepare', title: '식전 영상 제작용 사진 · 문구 보내기', description: '사진 20~30장과 넣고 싶은 문구를 보내 주세요.', daysBefore: 30, when: VIDEO_MAKE },
    { kind: 'confirm', title: '폐백 참석 가족 · 진행 순서 확인', daysBefore: 14, when: is('ceremonyParts', 'paebaek', 'wed_paebaek') },
    { kind: 'prepare', title: '지인 사회자 성함 · 연락처 보내기', description: '리허설 시간과 큐시트를 미리 보내 드려요.', daysBefore: 14, when: notPicked('mc', 'mc') },
    { kind: 'prepare', title: '주례 하실 분 성함 · 연락처 보내기', daysBefore: 14, when: is('officiant', 'family') },
    { kind: 'prepare', title: '입장 · 퇴장 BGM 보내기', description: 'mp3 파일이나 곡 목록을 보내 주세요.', daysBefore: 14 },
    { kind: 'prepare', title: '식전 영상 파일 보내기 (mp4)', description: '상영 테스트를 위해 D-14까지 보내 주세요.', daysBefore: 14, when: VIDEO_PLAY },
    { kind: 'prepare', title: '혼주 · 하객 좌석 배치 요청 보내기', daysBefore: 10 },
    { kind: 'prepare', title: '가족 원판 촬영 명단 보내기', description: '촬영 순서와 가족 명단을 알려주시면 원판 촬영이 빨라져요.', daysBefore: 7, when: any(has('snap', 'photo_wed_basic', 'photo_wed_premium'), has('weddingVideo', 'photo_wed_video')) },
    { kind: 'confirm', title: '부모님 꽃(코사지) 수량 확인', daysBefore: 7 },
  ],
  dol: [
    { kind: 'confirm', title: '돌상 · 테마 시안 확인', description: '플래너가 보내 드린 시안을 보고 의견을 알려주세요.', daysBefore: 25 },
    { kind: 'prepare', title: '성장 영상 제작용 사진 · 문구 보내기', description: '사진 20~30장과 넣고 싶은 문구를 보내 주세요.', daysBefore: 21, when: VIDEO_MAKE },
    { kind: 'prepare', title: '성장 영상 파일 보내기 (mp4)', description: '상영 테스트를 위해 D-7까지 보내 주세요.', daysBefore: 7, when: VIDEO_PLAY },
    { kind: 'confirm', title: '돌잡이 · 이벤트 순서 확인', description: '돌잡이 소품은 엔젤스데이가 준비해요. 따로 올리고 싶은 물건이 있으면 알려주세요.', daysBefore: 7, when: (b) => b.requirements?.doljabi !== false },
  ],
  birthday: [
    { kind: 'confirm', title: '상차림 · 꽃장식 시안 확인', daysBefore: 18 },
    { kind: 'prepare', title: '현수막 문구 보내기', description: '예) “사랑하는 어머니의 칠순을 축하드립니다”', daysBefore: 14, when: has('banner', 'deco_banner') },
    { kind: 'prepare', title: '가족 영상 제작용 사진 · 문구 보내기', description: '사진 20~30장과 넣고 싶은 문구를 보내 주세요.', daysBefore: 21, when: VIDEO_MAKE },
    { kind: 'prepare', title: '가족 영상 파일 보내기 (mp4)', daysBefore: 7, when: VIDEO_PLAY },
    { kind: 'confirm', title: '진행 순서 확정해 알려주기', description: '헌수 · 큰절 · 가족 인사 순서를 알려주시면 큐시트에 반영해요.', daysBefore: 7 },
  ],
  corporate: [
    { kind: 'confirm', title: '좌석 배치도 확인', daysBefore: 14 },
    { kind: 'prepare', title: '현수막 · 포토월 문구 · 로고 파일 보내기', daysBefore: 14, when: has('deco', 'deco_banner', 'deco_photowall') },
    { kind: 'prepare', title: '행사 진행 순서 · 발표 자료 보내기', daysBefore: 10 },
    { kind: 'confirm', title: '세금계산서 발행 정보 확인', daysBefore: 7, when: has('taxInvoice') },
  ],
  catering: [
    { kind: 'confirm', title: '행사장 사용 허가 · 전기 사용 확인', daysBefore: 10 },
    { kind: 'prepare', title: '현장 담당자 연락처 보내기', daysBefore: 5 },
    { kind: 'prepare', title: '차량 진입 · 주차 위치 알려주기', daysBefore: 3 },
  ],
};

const SCHEDULES: Record<EventType, (start: string) => ScheduleItem[]> = {
  wedding: (s) => [
    { time: shift(s, -120), title: '신부 대기실 입실 · 메이크업 마무리' },
    { time: shift(s, -60), title: '하객 맞이 · 포토 테이블' },
    { time: s, title: '본식 시작' },
    { time: shift(s, 40), title: '양가 인사 · 단체 사진' },
    { time: shift(s, 50), title: '피로연 · 뷔페 오픈' },
    { time: shift(s, 150), title: '마무리 · 퇴장' },
  ],
  dol: (s) => [
    { time: shift(s, -60), title: '가족 도착 · 돌상 앞 가족사진' },
    { time: shift(s, -20), title: '손님 맞이' },
    { time: s, title: '돌잔치 시작 · 성장 영상' },
    { time: shift(s, 20), title: '돌잡이 · 이벤트' },
    { time: shift(s, 40), title: '식사 · 자유 시간' },
    { time: shift(s, 150), title: '마무리' },
  ],
  birthday: (s) => [
    { time: shift(s, -40), title: '가족 도착 · 상차림 확인' },
    { time: s, title: '잔치 시작 · 주인공 입장' },
    { time: shift(s, 15), title: '헌수 · 큰절 · 가족 영상' },
    { time: shift(s, 40), title: '식사 · 축하 공연' },
    { time: shift(s, 120), title: '가족 단체 사진 · 마무리' },
  ],
  corporate: (s) => [
    { time: shift(s, -90), title: '장비 리허설' },
    { time: shift(s, -30), title: '참석자 등록 · 웰컴 드링크' },
    { time: s, title: '개회 · 인사말' },
    { time: shift(s, 30), title: '식사 · 네트워킹' },
    { time: shift(s, 90), title: '시상 · 공연 · 레크리에이션' },
    { time: shift(s, 150), title: '폐회' },
  ],
  catering: (s) => [
    { time: shift(s, -150), title: '케이터링팀 출발' },
    { time: shift(s, -90), title: '현장 도착 · 세팅' },
    { time: s, title: '뷔페 오픈' },
    { time: shift(s, 120), title: '서비스 마감 · 정리 · 철수' },
  ],
};

function shift(hhmm: string, minutes: number): string {
  const [h, m] = hhmm.split(':').map(Number);
  const t = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** 결제 이후 준비 리스트·체크리스트·당일 일정을 템플릿으로 생성합니다. 예약 내용에 없는 항목은 빼고, 이미 지난 날짜는 오늘로 당깁니다. */
export function generatePrep(b: Booking, today = todayKST()): Pick<Booking, 'prepTasks' | 'checklist' | 'daySchedule'> {
  const due = (daysBefore: number) => {
    const d = addDays(b.date, -daysBefore);
    return diffDays(today, d) < 0 ? today : d;
  };
  const fits = (t: { when?: When }) => !t.when || t.when(b);
  const prepTasks: PrepTask[] = [...COMMON_TASKS.slice(0, 1), ...TASKS[b.eventType], ...COMMON_TASKS.slice(1)]
    .filter(fits)
    .sort((a, z) => z.daysBefore - a.daysBefore)
    .map((t) => ({ id: uid('pt'), title: t.title, owner: t.owner, dueDate: due(t.daysBefore), status: 'todo', visibleToCustomer: t.visible ?? true }));
  const checklist: ChecklistItem[] = [...CHECKS[b.eventType], ...COMMON_CHECKS]
    .filter(fits)
    .sort((a, z) => z.daysBefore - a.daysBefore)
    .map((c) => ({ id: uid('ck'), title: c.title, description: c.description, kind: c.kind, dueDate: due(c.daysBefore), done: false, addedBy: 'template' }));
  return { prepTasks, checklist, daySchedule: SCHEDULES[b.eventType](b.time) };
}

/** 기본 체크리스트를 지금 템플릿으로 다시 맞춥니다. 같은 항목은 완료 여부를 그대로 두고, 관리자 · 고객이 직접 넣은 항목은 남깁니다. */
export function refreshChecklist(b: Booking, today = todayKST()): ChecklistItem[] {
  const old = new Map(b.checklist.filter((c) => c.addedBy === 'template').map((c) => [c.title, c]));
  const fresh = generatePrep(b, today).checklist.map((c) => {
    const o = old.get(c.title);
    return o ? { ...c, id: o.id, done: o.done, doneAt: o.doneAt } : c;
  });
  return [...fresh, ...b.checklist.filter((c) => c.addedBy !== 'template')].sort((a, z) => a.dueDate.localeCompare(z.dueDate));
}

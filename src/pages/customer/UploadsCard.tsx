import type { Booking, EventType } from '@shared/types';
import { UploadBox, UploadList } from '../../components/Uploads';
import { useToday } from '../../data/hooks';

const LEAD: Record<EventType, string> = {
  wedding: '식전 영상 · BGM · 식순 · 좌석 배치표 · 원판 명단처럼 홀에 보내 주실 자료를 여기에 올려 주세요.',
  dol: '성장 영상 · 포토테이블 사진 · 식순 · BGM처럼 홀에 보내 주실 자료를 여기에 올려 주세요.',
  birthday: '영상 · 사진 · 식순 · 좌석 배치처럼 홀에 보내 주실 자료를 여기에 올려 주세요.',
  corporate: '행사 진행표 · 참석자 명단 · 로고 · 현수막 문구 · 발표 자료를 여기에 올려 주세요.',
  catering: '행사장 도면 · 사진 · 참석자 명단 · 로고 · 메뉴 요청서를 여기에 올려 주세요.',
};

/** 고객 ‘행사 자료 보내기’ — 올리면 담당자에게 알림이 가고 관리자 ‘자료’ 탭에 모입니다 */
export function UploadsCard({ booking: b }: { booking: Booking }) {
  const today = useToday();
  if (b.cancelledAt) return null;
  const closed = b.date < today;
  const count = (b.uploads ?? []).filter((u) => !u.removedAt).length;
  return (
    <section className="card uploads-card">
      <div className="row between wrap gap-8">
        <h3 className="title-md">행사 자료 보내기</h3>
        {count > 0 && <span className="badge badge--gold">보낸 자료 {count}개</span>}
      </div>
      <p className="body-sm text-muted mt-8">{LEAD[b.eventType]} 올리시면 담당자에게 바로 알려 드려요.</p>
      {!closed && (
        <div className="mt-16">
          <UploadBox booking={b} actor="customer" />
        </div>
      )}
      <div className="mt-16">
        <UploadList booking={b} />
      </div>
    </section>
  );
}

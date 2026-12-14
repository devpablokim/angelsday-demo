import * as ops from '@shared/ops';
import type { Booking, UploadedFile } from '@shared/types';
import { useState } from 'react';
import { UploadBox, UploadList } from '../../../components/Uploads';
import { Sheet, useToast } from '../../../components/ui';
import { useStore } from '../../../data/hooks';
import { useSaveBooking } from '../adminUtils';

/** 고객 자료 — 고객이 올린 식순 · 영상 · 명단 · 도면 등을 내려받고, 담당자도 자료를 올릴 수 있어요 */
export function FilesTab({ booking: b }: { booking: Booking }) {
  const store = useStore();
  const toast = useToast();
  const save = useSaveBooking();
  const [target, setTarget] = useState<UploadedFile | null>(null);
  const live = (b.uploads ?? []).filter((u) => !u.removedAt);
  const fromCustomer = live.filter((u) => u.by === 'customer').length;

  async function remove(u: UploadedFile) {
    try {
      await store.deleteFile(u.path);
    } catch (e) {
      toast(e instanceof Error ? e.message : '파일을 지우지 못했어요.', 'error');
      return;
    }
    if (await save(ops.removeUpload(b, u.id), '자료를 지웠어요.')) setTarget(null);
  }

  return (
    <div className="detail-grid">
      <section className="card">
        <div className="card__head">
          <div className="title-md">받은 자료</div>
          <span className="caption">
            고객 {fromCustomer}개 · 엔젤스데이 {live.length - fromCustomer}개
          </span>
        </div>
        {live.length === 0 && !(b.uploads ?? []).length ? (
          <p className="body-sm text-muted">아직 올라온 자료가 없어요. 고객 페이지의 ‘행사 자료 보내기’에서 올릴 수 있어요.</p>
        ) : (
          <UploadList booking={b} onRemove={setTarget} showRemoved />
        )}
      </section>
      <section className="card">
        <div className="title-md">자료 올리기</div>
        <p className="caption mt-8">좌석 배치도 · 견적 참고 자료처럼 고객과 나눌 파일을 올리면 고객 페이지에도 보여요.</p>
        <div className="mt-16">
          <UploadBox booking={b} actor="admin" />
        </div>
      </section>
      <Sheet
        open={!!target}
        onClose={() => setTarget(null)}
        title="자료를 지울까요?"
        footer={
          <button className="btn btn--danger btn--block" onClick={() => target && void remove(target)}>
            지우기
          </button>
        }
      >
        <p className="body-sm">‘{target?.name}’ 파일을 지워요. 누가 언제 올렸는지 기록은 남아요.</p>
      </Sheet>
    </div>
  );
}

// 직원 알림 메일 — 고객이 취소 요청 · 자료 업로드 · 인원/홀 변경을 하면 adminData/notify 의 주소로 보냅니다.
import { withAdminDefaults } from '../../shared/adminDocs';
import { emailHtml } from '../../shared/emailRules';
import { noticeEnabled, staffNotices } from '../../shared/staffNotify';
import type { Booking, NotifySettings } from '../../shared/types';
import { logger } from 'firebase-functions';
import { baseUrl, db } from './app';
import { emailText } from './mail';

export async function notifyStaff(before: Booking | null, after: Booking): Promise<number> {
  const notices = staffNotices(before, after, baseUrl());
  if (!notices.length) return 0;
  const snap = await db.doc('adminData/notify').get();
  const settings = withAdminDefaults('notify', snap.exists ? (snap.data() as Partial<NotifySettings>) : undefined);
  const to = settings.emails.filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  let sent = 0;
  for (const n of notices) {
    if (!noticeEnabled({ ...settings, emails: to }, n.kind)) {
      logger.info('staff notice skipped (no recipients or disabled)', { bookingId: after.id, kind: n.kind });
      continue;
    }
    // 같은 요청 · 파일 · 변경으로 두 번 보내지 않도록 마커를 먼저 만듭니다
    const marker = db.doc(`emailSent/${after.id}__staff_${n.id}`);
    const queued = await db.runTransaction(async (tx) => {
      if ((await tx.get(marker)).exists) return false;
      tx.create(marker, { at: new Date().toISOString(), kind: n.kind });
      tx.create(db.collection('mail').doc(), {
        to,
        message: { subject: n.content.subject, html: emailHtml(n.content), text: emailText(n.content) },
        meta: { bookingId: after.id, ruleId: `staff_${n.kind}`, staff: true, createdAt: new Date().toISOString() },
      });
      return true;
    });
    if (queued) sent++;
  }
  return sent;
}

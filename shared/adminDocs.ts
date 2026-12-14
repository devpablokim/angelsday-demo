// 관리자 전용 문서의 기본값 (문서가 아직 없을 때)
import type { AdminDocs } from './types';

export const ADMIN_DOC_DEFAULTS: AdminDocs = {
  notify: { emails: [], onCancel: true, onUpload: true, onChange: true },
  vendors: { list: [] },
};

export function withAdminDefaults<K extends keyof AdminDocs>(name: K, d: Partial<AdminDocs[K]> | undefined | null): AdminDocs[K] {
  return { ...ADMIN_DOC_DEFAULTS[name], ...(d ?? {}) } as AdminDocs[K];
}

/** 업로드 파일 이름 — 경로에 안전한 글자만 남기고 앞에 시각을 붙입니다 */
export function uploadPath(bookingId: string, fileName: string, stamp = Date.now()): string {
  const dot = fileName.lastIndexOf('.');
  const ext = dot > 0 ? fileName.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8) : '';
  const base = (dot > 0 ? fileName.slice(0, dot) : fileName).replace(/[\\/#?%*:|"<>\s]+/g, '_').slice(0, 60) || 'file';
  return `bookings/${bookingId}/uploads/${stamp}-${base}${ext ? `.${ext}` : ''}`;
}

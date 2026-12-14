import { ADMIN_DOC_DEFAULTS } from '@shared/adminDocs';
import type { NotifySettings } from '@shared/types';
import { useEffect, useState } from 'react';
import { useToast } from '../../components/ui';
import { useAdminDoc, useStore } from '../../data/hooks';

const KINDS: { key: 'onCancel' | 'onUpload' | 'onChange'; label: string; hint: string }[] = [
  { key: 'onCancel', label: '취소 요청', hint: '고객이 ‘취소 요청’을 누르면' },
  { key: 'onUpload', label: '자료 업로드', hint: '고객이 식순 · 사진 · 영상 등 자료를 올리면' },
  { key: 'onChange', label: '인원 · 홀 변경', hint: '고객이 필요사항을 다시 제출해 인원 · 홀 · 장소가 바뀌면' },
];

/** 직원 알림 메일 — 고객 행동이 생기면 이 주소로 메일이 갑니다 (주소는 관리자만 볼 수 있어요) */
export function NotifyCard() {
  const store = useStore();
  const toast = useToast();
  const saved = useAdminDoc('notify');
  const [form, setForm] = useState<NotifySettings>(ADMIN_DOC_DEFAULTS.notify);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!saved) return;
    setForm(saved);
    setText(saved.emails.join('\n'));
  }, [saved]);

  const emails = text
    .split(/[\s,;]+/)
    .map((e) => e.trim())
    .filter(Boolean);
  const bad = emails.filter((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  const dirty = !!saved && JSON.stringify({ ...form, emails }) !== JSON.stringify(saved);

  async function save() {
    if (bad.length) return toast(`이메일 형식을 확인해 주세요: ${bad.join(', ')}`, 'error');
    setBusy(true);
    try {
      await store.saveAdminDoc('notify', { ...form, emails: [...new Set(emails)] });
      toast('직원 알림 메일 설정을 저장했어요.');
    } catch (e) {
      toast(e instanceof Error ? e.message : '저장하지 못했어요.', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <div className="card__head">
        <div className="title-md">직원 알림 메일</div>
        <button className="btn btn--primary btn--sm" disabled={!dirty || busy} onClick={() => void save()}>
          저장
        </button>
      </div>
      <p className="caption">고객이 아래 행동을 하면 담당자에게 바로 메일이 가요. 여러 명이면 줄을 바꿔 적어 주세요.</p>
      <label className="field mt-16">
        <span className="field__label">받는 사람</span>
        <textarea className="textarea" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder={'예약실@angelsday.kr\n담당자@angelsday.kr'} />
        {bad.length > 0 && <span className="field__error">이메일 형식이 아니에요: {bad.join(', ')}</span>}
      </label>
      <div className="stack gap-8 mt-16">
        {KINDS.map((k) => (
          <label key={k.key} className="check body-sm">
            <input type="checkbox" checked={form[k.key]} onChange={(e) => setForm({ ...form, [k.key]: e.target.checked })} />
            <span>
              <b className="text-ink">{k.label}</b> <span className="caption">— {k.hint}</span>
            </span>
          </label>
        ))}
      </div>
      {store.mode === 'demo' && <p className="caption mt-16">데모 모드에서는 저장만 되고 실제 메일은 운영 모드(Firebase)에서 발송돼요.</p>}
    </section>
  );
}

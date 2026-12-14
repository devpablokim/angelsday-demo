import { RELATION_OPTIONS, RELATION_OTHER } from '@shared/relations';
import type { EventType } from '@shared/types';

/** 예약자 관계 고르기 — 선택지에 없으면 '기타' + 직접 입력. value 는 보이는 글자 그대로 저장합니다. */
export function RelationPicker({ eventType, value, onChange, size = 'md' }: { eventType: EventType; value: string; onChange: (v: string) => void; size?: 'sm' | 'md' }) {
  const options = RELATION_OPTIONS[eventType];
  const preset = options.filter((o) => o !== RELATION_OTHER);
  const isOther = value !== '' && !preset.includes(value);
  return (
    <div className="stack gap-8">
      <div className="row wrap gap-8" role="radiogroup" aria-label="예약하신 분">
        {options.map((o) => {
          const on = o === RELATION_OTHER ? isOther : value === o;
          return (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={on}
              className={`chip ${size === 'sm' ? 'chip--sm' : ''} ${on ? 'chip--active' : ''}`}
              onClick={() => onChange(o === RELATION_OTHER ? (isOther ? value : RELATION_OTHER) : o)}
            >
              {o}
            </button>
          );
        })}
      </div>
      {isOther && (
        <input
          className="input"
          value={value === RELATION_OTHER ? '' : value}
          onChange={(e) => onChange(e.target.value.slice(0, 20) || RELATION_OTHER)}
          placeholder="예) 외삼촌, 이모, 비서실"
          aria-label="관계 직접 입력"
          maxLength={20}
        />
      )}
    </div>
  );
}

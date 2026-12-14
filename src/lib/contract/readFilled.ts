// 예약실이 엑셀로 작성한 계약서를 읽어 계약서 칸 값으로 바꿉니다.
// 어느 양식(돌 · 생신 · 웨딩 · 연회)인지는 양식의 고정 글자(항목 이름 칸)가 얼마나 같은지로 알아냅니다.
import { CONTRACT_TEMPLATES, contractTemplate } from '@shared/contract';
import type { ContractTemplateId } from '@shared/types';
import { readCell } from '../xlsx/cells';
import { NS, XlsxPackage } from '../xlsx/pkg';
import { openTemplate } from './generate';

const AMOUNT = /\d{1,3}(?:,\d{3})+|\d{4,}/;

export interface FilledContract {
  templateId: ContractTemplateId;
  /** 엑셀에 값이 있던 칸만 (빈 칸 · 안내 글자만 있는 칸은 빠짐) */
  values: Record<string, string>;
  /** 값이 들어 있던 칸 수 */
  filled: number;
  /** 양식이 얼마나 맞는지 (고정 글자 칸 일치 비율 0~1) */
  match: number;
}

interface TemplateText {
  /** 첫 장의 고정 글자 칸 (값 칸 제외) */
  labels: Map<string, string>;
  /** 값 칸에 원래 들어 있는 안내 글자 (예: ‘년 월 일 요일 시 분 ~ 시 분’) — 이것만 있으면 빈 칸으로 봅니다 */
  blanks: Map<string, string>;
}

const squash = (s: string) => s.replace(/\s+/g, '');

async function templateText(id: ContractTemplateId): Promise<TemplateText> {
  const pkg = await openTemplate(id);
  const blanks = new Map<string, string>();
  for (const f of contractTemplate(id).fields) {
    const t = f.sheet < pkg.sheets.length ? squash(readCell(pkg, pkg.sheet(f.sheet), f.cell)) : '';
    if (t) blanks.set(f.key, t);
  }
  const sheet = pkg.sheet(0);
  const fieldCells = new Set(
    contractTemplate(id)
      .fields.filter((f) => f.sheet === 0)
      .map((f) => f.cell.toUpperCase()),
  );
  const out = new Map<string, string>();
  for (const c of Array.from(pkg.doc(sheet.path).getElementsByTagNameNS(NS, 'c'))) {
    const ref = (c.getAttribute('r') ?? '').toUpperCase();
    if (!ref || fieldCells.has(ref)) continue;
    const t = squash(readCell(pkg, sheet, ref));
    if (t.length >= 2 && !/^\d+$/.test(t)) out.set(ref, t);
  }
  return { labels: out, blanks };
}

const textCache = new Map<ContractTemplateId, Promise<TemplateText>>();
const textOf = (id: ContractTemplateId) => {
  let p = textCache.get(id);
  if (!p) textCache.set(id, (p = templateText(id)));
  return p;
};

/** 엑셀 날짜 일련번호(예: 46368)를 2026-12-13 으로 */
function serialDate(v: string): string | null {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 36526 || n > 73050) return null;
  const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000);
  return d.toISOString().slice(0, 10);
}

export async function readFilledContract(bytes: Uint8Array): Promise<FilledContract> {
  let pkg: XlsxPackage;
  try {
    pkg = new XlsxPackage(bytes);
  } catch {
    throw new Error('엑셀(.xlsx) 파일을 열지 못했어요. 엑셀에서 ‘다른 이름으로 저장 → Excel 통합 문서(.xlsx)’로 저장해 올려 주세요.');
  }
  if (!pkg.sheets.length) throw new Error('시트가 없는 파일이에요.');

  // 어느 양식인지 — 고정 글자 칸이 가장 많이 같은 양식
  let best: { id: ContractTemplateId; match: number } | null = null;
  for (const t of CONTRACT_TEMPLATES) {
    const ls = (await textOf(t.id)).labels;
    if (!ls.size) continue;
    let hit = 0;
    for (const [ref, text] of ls) if (squash(readCell(pkg, pkg.sheet(0), ref)) === text) hit++;
    const match = hit / ls.size;
    if (!best || match > best.match) best = { id: t.id, match };
  }
  if (!best || best.match < 0.5) throw new Error('엔젤스데이 계약서 양식(돌 · 생신 · 웨딩 · 연회)이 아닌 것 같아요. 관리자에서 내려받은 양식에 작성한 파일을 올려 주세요.');

  const { blanks } = await textOf(best.id);
  const values: Record<string, string> = {};
  let filled = 0;
  for (const f of contractTemplate(best.id).fields) {
    if (f.sheet >= pkg.sheets.length) continue;
    let v = readCell(pkg, pkg.sheet(f.sheet), f.cell).replace(/\r\n/g, '\n').trim();
    if (!v || squash(v) === blanks.get(f.key)) continue;
    if (f.replaceAmount) v = (AMOUNT.exec(v)?.[0] ?? '').replace(/,/g, '');
    else if (/date/i.test(f.key) && f.kind !== 'number') v = serialDate(v) ?? v;
    if (!v) continue;
    values[f.key] = v;
    if (f.sheet === 0) filled++;
  }
  return { templateId: best.id, values, filled, match: best.match };
}

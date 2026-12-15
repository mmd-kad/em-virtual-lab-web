/**
 * Rich text for canvas labels: real sub/superscripts instead of `E_y` / `λ0`.
 *
 * Markup (the same one the i18n strings use, see src/ui/Rich.tsx):
 *   `E_{y}`, `λ_{0}`, `|H|^{2}` — braces optional for a single character: `E_y`.
 *   `*E*_{y}` renders an italic variable (physics notation: variables italic,
 *   units and multi-letter abbreviations upright).
 * Sub/superscripts are drawn at 70 % size with a shifted baseline, so the text
 * reads like a typeset symbol rather than a label with an underscore in it.
 * Meta on canvas is real meta: every canvas label in the app goes through here.
 */
import { FONT_SERIF_STACK } from './theme';

export interface RichPart {
  text: string;
  sub?: boolean;
  sup?: boolean;
  italic?: boolean;
}

const MARK = /([_^])(?:\{([^}]*)\}|(.))|\*([^*]+)\*/;

/** Parse the markup into parts. Text without markup yields one plain part. */
export function parseRich(s: string): RichPart[] {
  const out: RichPart[] = [];
  let rest = s;
  while (rest.length) {
    const m = MARK.exec(rest);
    if (!m) {
      out.push({ text: rest });
      break;
    }
    const at = m.index;
    if (at > 0) out.push({ text: rest.slice(0, at) });
    if (m[4] !== undefined) {
      // *italic* — variables are italic serif in the plan's notation (§5.1)
      out.push({ text: m[4], italic: true });
    } else {
      const kind = m[1];
      const body = m[2] ?? m[3] ?? '';
      out.push(kind === '_' ? { text: body, sub: true } : { text: body, sup: true });
    }
    rest = rest.slice(at + m[0].length);
  }
  return out;
}

export interface RichOpts {
  size: number;
  color: string;
  family?: string;
  weight?: number | string;
  align?: 'left' | 'center' | 'right';
  baseline?: 'top' | 'middle' | 'bottom' | 'alphabetic';
  italic?: boolean;
}

const SUB_SCALE = 0.85;
const SUB_DROP = 0.24;

function fontFor(o: RichOpts, part?: RichPart): string {
  const italic = part?.italic ?? o.italic;
  const size = o.size * (part?.sub || part?.sup ? SUB_SCALE : 1);
  return `${italic ? 'italic ' : ''}${o.weight ?? 400} ${size}px ${o.family ?? FONT_SERIF_STACK}`;
}

/** Total width of the laid-out parts, in CSS pixels. */
export function richWidth(ctx: CanvasRenderingContext2D, parts: RichPart[], o: RichOpts): number {
  const prev = ctx.font;
  let w = 0;
  for (const p of parts) {
    ctx.font = fontFor(o, p);
    w += ctx.measureText(p.text).width;
  }
  ctx.font = prev;
  return w;
}

/** Draw the parts at (x, y) honouring alignment and baseline. */
/** Canvas text is drawn on its alphabetic baseline, so a requested box edge is
 *  converted into a baseline offset. Without this the callers that say
 *  `baseline: 'top'` (every map caption and plot title) draw their ascenders
 *  above y and lose the top of the text. */
function baselineOffset(baseline: RichOpts['baseline'], size: number): number {
  switch (baseline) {
    case 'top':
      return size * 0.82;
    case 'middle':
      return size * 0.31;
    case 'bottom':
      return -size * 0.06;
    default:
      return 0;
  }
}

export function drawRichText(ctx: CanvasRenderingContext2D, parts: RichPart[], x: number, y: number, o: RichOpts): void {
  const total = richWidth(ctx, parts, o);
  const align = o.align ?? 'left';
  let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
  const prevAlign = ctx.textAlign;
  const prevBaseline = ctx.textBaseline;
  const base = y + baselineOffset(o.baseline, o.size);
  ctx.textAlign = 'left';
  ctx.fillStyle = o.color;
  for (const p of parts) {
    ctx.font = fontFor(o, p);
    const size = o.size * (p.sub || p.sup ? SUB_SCALE : 1);
    ctx.textBaseline = 'alphabetic';
    if (p.sup) ctx.fillText(p.text, cx, base - o.size * SUB_DROP);
    else if (p.sub) ctx.fillText(p.text, cx, base + size * SUB_DROP + o.size * 0.06);
    else ctx.fillText(p.text, cx, base);
    cx += ctx.measureText(p.text).width;
  }
  ctx.textAlign = prevAlign;
  ctx.textBaseline = prevBaseline;
}

/** Convenience: draw a markup string. */
export function drawRich(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, o: RichOpts): void {
  drawRichText(ctx, parseRich(s), x, y, o);
}

/** Convenience: measure a markup string. */
export function richTextWidth(ctx: CanvasRenderingContext2D, s: string, o: RichOpts): number {
  return richWidth(ctx, parseRich(s), o);
}

const SUBS: Record<string, string> = {
  '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
  '+': '₊', '-': '₋', '=': '₌', i: 'ᵢ', r: 'ᵣ', t: 'ₜ', x: 'ₓ', y: 'ᵧ', n: 'ₙ', a: 'ₐ', e: 'ₑ',
  o: 'ₒ', u: 'ᵤ', v: 'ᵥ', h: 'ₕ', k: 'ₖ', l: 'ₗ', m: 'ₘ', p: 'ₚ', s: 'ₛ',
};
const SUPS: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹',
  '+': '⁺', '-': '⁻', '=': '⁼', i: 'ⁱ', n: 'ⁿ', x: 'ˣ', a: 'ᵃ', e: 'ᵉ', o: 'ᵒ', u: 'ᵘ', v: 'ᵛ',
};

/**
 * Markup → plain Unicode text for contexts that cannot typeset Rich markup:
 * <option> labels, aria-labels and title attributes. `*E*_{y}` → `Eᵧ`,
 * `*λ*_{0}` → `λ₀`, stray asterisks dropped. Unmappable sub/superscripts
 * fall back to `_x` / `^x` so nothing is silently lost.
 */
export function plainText(s: string): string {
  const mapRun = (txt: string, table: Record<string, string>, prefix: string): string => {
    const chars = [...txt];
    return chars.every((c) => table[c] !== undefined)
      ? chars.map((c) => table[c]).join('')
      : prefix + txt;
  };
  return parseRich(s)
    .map((part) => {
      if (part.sub) return mapRun(part.text, SUBS, '_');
      if (part.sup) return mapRun(part.text, SUPS, '^');
      return part.text;
    })
    .join('')
    .replaceAll('*', '');
}

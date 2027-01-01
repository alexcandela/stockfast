import { YearSummary } from './year';

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

/** What the image is about: the whole year, the best product or how you sell. */
export type CardTopic = 'year' | 'star' | 'style';

export interface CardOptions {
  topic: CardTopic;
  /** Shows euros; without them it only tells units. */
  amounts: boolean;
  /** The year is not over yet. */
  ongoing: boolean;
}

const FONT = "Figtree, system-ui, 'Segoe UI', sans-serif";
const VIOLET = '#5148c9';
const DEEP = '#413aa8';
const PAPER = '#f6f5fd';
const INK = '#1b1846';
const SOFT = '#5c5886';
const LINE = '#d9d6f0';
const BAR = '#a29cf0';

/** The tag: a price label hanging from a string, the thing every sale starts with. */
const TAG = { left: 90, right: 990, top: 96, bottom: 1250, cut: 150, hole: 206 };
const LEFT = 160;
const WIDTH = CARD_WIDTH - 2 * LEFT;
const MIDDLE = CARD_WIDTH / 2;

const grouped = (n: number) => Math.round(n).toLocaleString('es-ES', { useGrouping: 'always' } as never);
const euros = (amount: number) => `${grouped(amount)} €`;
const sales = (units: number) => `${grouped(units)} ${units === 1 ? 'venta' : 'ventas'}`;

/** Cuts a text with "…" so it fits in `width` with the current font. */
function fit(ctx: CanvasRenderingContext2D, text: string, width: number): string {
  if (ctx.measureText(text).width <= width) return text;
  let cut = text;
  while (cut && ctx.measureText(`${cut}…`).width > width) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

/** Splits a text in lines no wider than `width`. */
function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= width) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  return lines;
}

export function drawYearCard(ctx: CanvasRenderingContext2D, year: YearSummary, { topic, amounts, ongoing }: CardOptions) {
  const font = (size: number, weight: number) => (ctx.font = `${weight} ${size}px ${FONT}`);
  const write = (text: string, x: number, y: number, size: number, weight: number, color: string, width = WIDTH) => {
    font(size, weight);
    ctx.fillStyle = color;
    ctx.fillText(fit(ctx, text, width), x, y);
  };
  /** As big as it fits in `lines` lines; returns the y of the last one. */
  const headline = (text: string, y: number, biggest: number, lines: number): number => {
    let size = biggest;
    font(size, 800);
    let parts = wrap(ctx, text, WIDTH);
    while (size > 64 && (parts.length > lines || parts.some((part) => ctx.measureText(part).width > WIDTH))) {
      size -= 4;
      font(size, 800);
      parts = wrap(ctx, text, WIDTH);
    }
    parts = parts.slice(0, lines);
    parts.forEach((part, i) => write(part, LEFT, y + size * 0.76 + i * size, size, 800, INK));
    return y + size * 0.76 + (parts.length - 1) * size;
  };
  const rule = (y: number) => {
    ctx.fillStyle = LINE;
    ctx.fillRect(LEFT, y, WIDTH, 2);
  };

  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';
  drawTag(ctx);

  const when = ongoing ? `${year.year} hasta hoy` : `${year.year}`;
  if (topic === 'star' && year.podium.length) {
    const star = year.podium[0];
    write(`Mi producto estrella de ${when}`, LEFT, 340, 42, 600, SOFT);
    const end = headline(star.name, 400, 150, 4);
    write(amounts ? `${euros(star.benefit)} de beneficio` : sales(star.units), LEFT, end + 104, 56, 700, VIOLET);
    write(amounts ? `con ${sales(star.units)}` : `de las ${grouped(year.units)} del año`, LEFT, end + 160, 38, 500, SOFT);
  } else if (topic === 'style' && year.style) {
    write(`Mi forma de vender en ${when}`, LEFT, 340, 42, 600, SOFT);
    const end = headline(year.style.name, 400, 190, 3);
    font(46, 600);
    wrap(ctx, year.style.reason, WIDTH)
      .slice(0, 2)
      .forEach((line, i) => write(line, LEFT, end + 104 + i * 58, 46, 600, VIOLET));
    drawMonths(ctx, year, false, 860, 1080);
  } else {
    write(`Mi ${when}`, LEFT, 340, 42, 600, SOFT);
    const end = headline(amounts ? euros(year.benefit) : sales(year.units), 384, 170, 1);
    write(amounts ? `de beneficio con ${sales(year.units)}` : `de ${year.models} ${year.models === 1 ? 'modelo' : 'modelos distintos'}`, LEFT, end + 66, 40, 600, VIOLET);
    drawMonths(ctx, year, amounts, 650, 800);
    year.podium.forEach((product, i) => {
      const y = 930 + i * 78;
      rule(y - 52);
      write(`${i + 1}`, LEFT, y, 40, 800, VIOLET);
      const figure = amounts ? euros(product.benefit) : `${product.units} uds.`;
      ctx.textAlign = 'right';
      write(figure, LEFT + WIDTH, y, 36, 700, INK);
      const taken = ctx.measureText(figure).width;
      ctx.textAlign = 'left';
      write(product.name, LEFT + 52, y, 36, 600, INK, WIDTH - 52 - taken - 32);
    });
  }

  rule(1142);
  write('stockfast', LEFT, 1202, 40, 800, INK);
  write('.', LEFT + ctx.measureText('stockfast').width, 1202, 40, 800, VIOLET);
  ctx.textAlign = 'right';
  write(`${year.year}`, LEFT + WIDTH, 1202, 40, 700, SOFT);
  ctx.textAlign = 'left';
}

/** Violet page with the tag on it, its hole and the string. */
function drawTag(ctx: CanvasRenderingContext2D) {
  const { left, right, top, bottom, cut, hole } = TAG;
  ctx.fillStyle = VIOLET;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  const shape = (offset: number) => {
    ctx.beginPath();
    ctx.moveTo(left + cut, top + offset);
    ctx.lineTo(right - cut, top + offset);
    ctx.arcTo(right, top + cut * 0.9 + offset, right, top + cut * 2 + offset, 48);
    ctx.arcTo(right, bottom + offset, left, bottom + offset, 48);
    ctx.arcTo(left, bottom + offset, left, top + offset, 48);
    ctx.arcTo(left, top + cut * 0.9 + offset, left + cut, top + offset, 48);
    ctx.closePath();
  };
  ctx.fillStyle = DEEP;
  shape(22);
  ctx.fill();
  ctx.fillStyle = PAPER;
  shape(0);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(MIDDLE, hole, 44, 0, Math.PI * 2);
  ctx.fillStyle = BAR;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(MIDDLE, hole, 26, 0, Math.PI * 2);
  ctx.fillStyle = VIOLET;
  ctx.fill();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (const bend of [-70, 70]) {
    ctx.beginPath();
    ctx.moveTo(MIDDLE, hole);
    ctx.bezierCurveTo(MIDDLE + bend, hole - 70, MIDDLE + bend * 1.3, 60, MIDDLE + bend * 0.5 + 60, -10);
    ctx.stroke();
  }
}

/** A column per month between `top` and `base`, the best one darker. */
function drawMonths(ctx: CanvasRenderingContext2D, year: YearSummary, amounts: boolean, top: number, base: number) {
  const values = year.months.map((month) => Math.max(0, amounts ? month.benefit : month.units));
  const max = Math.max(...values);
  const step = WIDTH / 12;
  ctx.textAlign = 'center';
  values.forEach((value, i) => {
    const isTop = max > 0 && value === max;
    const height = max > 0 ? Math.max(6, (value / max) * (base - top)) : 6;
    ctx.fillStyle = isTop ? VIOLET : BAR;
    ctx.beginPath();
    ctx.roundRect(LEFT + step * i + 7, base - height, step - 14, height, [8, 8, 0, 0]);
    ctx.fill();
    ctx.font = `${isTop ? 800 : 600} 26px ${FONT}`;
    ctx.fillStyle = isTop ? INK : SOFT;
    ctx.fillText(year.months[i].label.slice(0, 1), LEFT + step * (i + 0.5), base + 36);
  });
  ctx.textAlign = 'left';
}

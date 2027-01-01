import { saleOf } from '../../../testing/sales';
import { yearSummary } from './year';
import { CARD_HEIGHT, CARD_WIDTH, CardTopic, drawYearCard } from './year-card';

interface Box {
  text: string;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Draws for real and keeps where each text landed. */
function texts(names: string[], price: number, topic: CardTopic, amounts: boolean, ongoing: boolean): Box[] {
  const canvas = document.createElement('canvas');
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d')!;
  const boxes: Box[] = [];
  const fill = ctx.fillText.bind(ctx);
  ctx.fillText = (text: string, x: number, y: number) => {
    const m = ctx.measureText(text);
    boxes.push({
      text,
      left: x - m.actualBoundingBoxLeft,
      right: x + m.actualBoundingBoxRight,
      top: y - m.actualBoundingBoxAscent,
      bottom: y + m.actualBoundingBoxDescent,
    });
    fill(text, x, y);
  };
  const sales = names.map((name, i) => saleOf(name, 40, 5, price - i, `2026-0${i + 1}-01`));
  drawYearCard(ctx, yearSummary(sales, 2026), { topic, amounts, ongoing });
  return boxes;
}

describe('year card', () => {
  const short = ['Gorra'];
  const long = [
    'Chaqueta The North Face Nuptse Retro 1996 Edición Limitada Negra Talla Grande',
    'Zapatillas New Balance 9060 Triple Black',
    'Supercalifragilisticoespialidosamente',
  ];

  it('keeps every text on the tag and never over another', () => {
    for (const names of [short, long])
      for (const price of [20, 90_000])
        for (const topic of ['year', 'star', 'style'] as const)
          for (const amounts of [true, false])
            for (const ongoing of [true, false]) {
              const boxes = texts(names, price, topic, amounts, ongoing);
              const where = `${topic} ${names[0]} ${price}`;
              for (const box of boxes) {
                expect(box.left).withContext(`${where}: ${box.text}`).toBeGreaterThan(130);
                expect(box.right).withContext(`${where}: ${box.text}`).toBeLessThan(950);
                expect(box.bottom).withContext(`${where}: ${box.text}`).toBeLessThan(1240);
              }
              boxes.forEach((a, i) =>
                boxes.slice(i + 1).forEach((b) => {
                  const apart = a.right <= b.left + 2 || b.right <= a.left + 2 || a.bottom <= b.top || b.bottom <= a.top;
                  expect(apart).withContext(`${where}: "${a.text}" over "${b.text}"`).toBeTrue();
                }),
              );
            }
  });

  it('only tells money when asked to', () => {
    for (const topic of ['year', 'star', 'style'] as const) {
      expect(texts(short, 20, topic, false, false).some(({ text }) => text.includes('€'))).toBeFalse();
    }
    expect(texts(short, 20, 'year', true, false).some(({ text }) => text.includes('€'))).toBeTrue();
  });
});

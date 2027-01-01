import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { MemoryStore } from '../src/store.js';
import type { WorkOrder } from '../src/types.js';

const BACKGROUND = '#f6f7f9';
const BACKGROUND_RULE = `html { background-color: ${BACKGROUND}; }`;

const ORDERS: WorkOrder[] = [
  { id: 1, title: 'Old closed job', client: 'Harbor Cafe', status: 'closed', dueDate: '2026-01-05' },
  { id: 2, title: 'Overdue job', client: 'Maple Bakery', status: 'open', dueDate: '2026-11-01' },
  { id: 3, title: 'Job in progress', client: 'Blue Door Diner', status: 'in_progress', dueDate: '2026-12-01' },
];

const NOW = new Date('2026-11-25T15:00:00Z');

let server: Server | undefined;

async function start(orders: WorkOrder[]): Promise<string> {
  server = createServer(createApp(new MemoryStore(orders), () => NOW));
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  if (server) await new Promise((resolve) => server!.close(resolve));
  server = undefined;
});

async function page(base: string, query = ''): Promise<string> {
  const response = await fetch(`${base}/${query}`);
  expect(response.status).toBe(200);
  return response.text();
}

/** WCAG relative luminance of a #rrggbb or #rgb color. */
function luminance(hex: string): number {
  const digits = hex.length === 4 ? [...hex.slice(1)].map((d) => d + d).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(digits.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light! + 0.05) / (dark! + 0.05);
}

describe('page background', () => {
  it('1. fills the whole window with very light cool grey', async () => {
    const html = await page(await start(ORDERS));
    // Set on <html>, not the centred <body>, so it covers the whole window.
    expect(html).toContain(BACKGROUND_RULE);
    expect(html.match(/background/g)).toHaveLength(1);
  });

  it.each([
    ['all orders', ORDERS, ''],
    ['a status choice', ORDERS, '?status=closed'],
    ['a client search', ORDERS, '?client=maple'],
    ['a search and a status', ORDERS, '?status=open&client=MAPLE'],
    ['a search with no matches', ORDERS, '?client=nobody'],
    ['an empty list', [], ''],
  ] as [string, WorkOrder[], string][])('2. is the same on every view: %s', async (_name, orders, query) => {
    expect(await page(await start(orders), query)).toContain(BACKGROUND_RULE);
  });

  it('3. keeps normal text and the red "Overdue" label at a contrast of at least 4.5:1', async () => {
    const html = await page(await start(ORDERS));
    // The page sets no text color, so normal text is the browser default, black.
    expect(html).not.toMatch(/body \{[^}]*[^-]color:/);
    expect(contrast('#000', BACKGROUND)).toBeGreaterThanOrEqual(4.5);
    const red = /\.overdue \{[^}]*color: (#[0-9a-f]+);/.exec(html)?.[1];
    expect(red).toBe('#c00');
    expect(contrast(red!, BACKGROUND)).toBeGreaterThanOrEqual(4.5);
  });

  it('4. leaves the API list unchanged', async () => {
    const body = (await (await fetch(`${await start(ORDERS)}/api/work-orders`)).json()) as WorkOrder[];
    expect(body.map((o) => o.id)).toEqual([2, 3, 1]);
  });
});

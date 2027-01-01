import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { MemoryStore } from '../src/store.js';
import type { Status, WorkOrder } from '../src/types.js';

function order(id: number, status: Status, dueDate: string, client = 'Harbor Cafe'): WorkOrder {
  return { id, title: `Order ${id}`, client, status, dueDate };
}

/** 2026-11-25 at 15:00 UTC is 10:00 on 2026-11-25 in New York. */
const NOW = new Date('2026-11-25T15:00:00Z');

/** Two overdue (1, 2), one due today (3), one closed long ago (4), one due later (5). */
const MIXED: WorkOrder[] = [
  order(1, 'open', '2026-11-20', 'Harbor Cafe'),
  order(2, 'in_progress', '2026-11-24', 'Maple Bakery'),
  order(3, 'open', '2026-11-25', 'Blue Door Diner'),
  order(4, 'closed', '2026-01-05', 'Harbor Cafe'),
  order(5, 'open', '2026-12-01', 'Maple Bakery'),
];

let server: Server | undefined;

async function start(orders: WorkOrder[], now: Date = NOW): Promise<string> {
  server = createServer(createApp(new MemoryStore(orders), () => now));
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function stop(): Promise<void> {
  if (server) await new Promise((resolve) => server!.close(resolve));
  server = undefined;
}

afterEach(stop);

async function page(base: string, query = ''): Promise<string> {
  const response = await fetch(`${base}/${query}`);
  expect(response.status).toBe(200);
  return response.text();
}

describe('number of overdue work orders at the top of the list', () => {
  it('1. shows the line directly under the open-orders line, before the search box and the table', async () => {
    const html = await page(await start(MIXED));
    expect(html).toContain(
      '<p class="open-count">4 open work orders</p>\n  <p class="overdue-count">2 overdue work orders</p>',
    );
    const count = html.indexOf('class="overdue-count"');
    expect(count).toBeGreaterThan(html.indexOf('<h1>'));
    expect(count).toBeLessThan(html.indexOf('<form role="search"'));
    expect(count).toBeLessThan(html.indexOf('<nav'));
    expect(count).toBeLessThan(html.indexOf('<table>'));
  });

  it('2. counts only open and in-progress orders whose due date has passed', async () => {
    const html = await page(
      await start([order(1, 'open', '2026-11-24'), order(2, 'in_progress', '2026-10-01'), order(3, 'open', '2026-11-30')]),
    );
    expect(html).toContain('<p class="overdue-count">2 overdue work orders</p>');
  });

  it('3. does not count an order due today, nor a closed order however old', async () => {
    const html = await page(
      await start([order(1, 'open', '2026-11-25'), order(2, 'in_progress', '2026-11-25'), order(3, 'closed', '2020-01-01')]),
    );
    expect(html).toContain('<p class="overdue-count">0 overdue work orders</p>');
  });

  it('4. says "1 overdue work order" for one', async () => {
    const html = await page(await start([order(1, 'open', '2026-11-24'), order(2, 'open', '2026-11-25')]));
    expect(html).toContain('<p class="overdue-count">1 overdue work order</p>');
  });

  it('4. says "0 overdue work orders" when nothing is overdue', async () => {
    const html = await page(await start([order(1, 'open', '2026-12-01'), order(2, 'closed', '2026-01-01')]));
    expect(html).toContain('<p class="overdue-count">0 overdue work orders</p>');
  });

  it('4. says "0 overdue work orders" when there are no orders', async () => {
    const html = await page(await start([]));
    expect(html).toContain('<p class="overdue-count">0 overdue work orders</p>');
  });

  it.each(['?status=closed', '?status=open', '?client=acme', '?client=blue', '?status=in_progress&client=maple'])(
    '5. counts all orders whatever the filter or search: %s',
    async (query) => {
      const html = await page(await start(MIXED), query);
      expect(html).toContain('<p class="overdue-count">2 overdue work orders</p>');
    },
  );

  it('6. decides "today" in New York, whatever the machine time zone', async () => {
    const orders = [order(1, 'open', '2026-11-24')];
    // 03:00 UTC on Nov 25 is still Nov 24 in New York: due today, not overdue yet.
    expect(await page(await start(orders, new Date('2026-11-25T03:00:00Z')))).toContain(
      '<p class="overdue-count">0 overdue work orders</p>',
    );
    await stop();
    // 05:00 UTC on Nov 25 is just after midnight in New York: now overdue.
    expect(await page(await start(orders, new Date('2026-11-25T05:00:00Z')))).toContain(
      '<p class="overdue-count">1 overdue work order</p>',
    );
  });

  it('7. leaves the open-orders line and the "orders listed" line as they are', async () => {
    const html = await page(await start(MIXED), '?status=open');
    expect(html).toContain('<p class="open-count">4 open work orders</p>');
    expect(html).toContain('<p class="count">3 orders listed</p>');
  });

  it('7. leaves the API list unchanged', async () => {
    const body = (await (await fetch(`${await start(MIXED)}/api/work-orders`)).json()) as WorkOrder[];
    expect(body.map((o) => o.id)).toEqual([2, 1, 3, 5, 4]);
    expect(body[0]).toEqual(MIXED[1]);
  });
});

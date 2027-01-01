# work orders tests

## Summary
A new line near the top of the work orders page, just under "N open work orders", will say how many orders are overdue, for example "2 overdue work orders". It uses the same overdue rule as the red "Overdue" label, so an order due today doesn't count and a closed order never does. Like the open count, it counts every order, whatever status is chosen or client is searched.

## Behaviors
1. The page shows a line such as "2 overdue work orders", directly under the open-orders line and above the search box.
2. It counts only open and in-progress orders whose due date has passed in New York time.
3. An order due today is not counted, and a closed order is never counted, however old its due date.
4. One overdue order reads "1 overdue work order". None, or an empty list, reads "0 overdue work orders".
5. The number stays the same with any status choice or client search.
6. "Today" is decided in New York, so the number is the same whatever the machine's time zone is.
7. The open-orders line, the "orders listed" line and `GET /api/work-orders` stay as they are.

## What changes
| File | Change |
| --- | --- |
| `src/app.ts` | Count the overdue orders among all orders and pass the number to the page |
| `src/page.ts` | Show the new line after the open-orders line |
| `test/overdue-count.test.ts` | New tests |
| `README.md` | New section "Number of overdue orders" |

## Tests
- A mixed list counts only the past-due open and in-progress orders.
- Due today, and closed orders, are not counted.
- "1 overdue work order", "0" with nothing overdue, and "0" with no orders.
- The same number under `?status=closed`, `?client=…` and the two together.
- The line sits before the search box and the table.
- Just before and just after midnight in New York (03:00 and 05:00 UTC).
- The API and the open-orders line are unchanged.

## How to check
1–7. Run `TZ=UTC npx vitest run test/overdue-count.test.ts`. Each behavior has its own named test, and all must pass.
All. `TZ=UTC npm run check` and `TZ=Asia/Tokyo npm test` must both pass, with every existing test unchanged.

## Not included
- The number is plain text, not a link that filters the list to overdue orders.
- Nothing in the request conflicts with the existing tests. The open-count tests check that line's exact text, so the overdue count goes on its own line rather than being added to it.

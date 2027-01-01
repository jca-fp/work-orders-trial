# Background

## Summary
The work orders page will get one soft, solid background color across the whole browser window, in place of plain white. Everything else on the page stays the same. Text, the red "Overdue" label and the layout look as they do now, and they stay easy to read.

## Behaviors
1. The work orders page has one solid background color, the one chosen below, that fills the whole browser window and not just the middle column.
2. The background is the same on every view of the page: any status choice, any client search, a search with no matches, and an empty list.
3. Normal text and the red "Overdue" label keep a contrast of at least 4.5:1 against the new background, so they stay readable.
4. Everything the page says and lists stays the same, and so does `GET /api/work-orders`. All existing tests pass unchanged.

## What changes
| File | Change |
| --- | --- |
| `src/page.ts` | Add the background color to the page's style, for the whole window |
| `test/background.test.ts` | New tests |
| `README.md` | One short line about the page background |

## Tests
- The page's style sets the chosen background color for the whole window.
- The same color appears under `?status=closed`, `?client=…`, a search with no matches, and with no orders.
- Contrast ratios worked out from the colors: normal text and the `#c00` "Overdue" red against the background are each at least 4.5:1.

## How to check
1. `TZ=UTC npx vitest run test/background.test.ts`: the "fills the whole window" test passes.
2. The same command: the "every view" tests pass for each query.
3. The same command: the contrast test passes.
4. `TZ=UTC npm run check` and `TZ=Asia/Tokyo npm test` both pass, with no existing test changed.

## Not included
- A dark mode, and separate colors for the table, the rows or the buttons.
- The short plain-text error replies (400, 404) aren't HTML pages, so they get no color.
- Closed orders are shown in grey (`#888`), which is already below 4.5:1 contrast on white. I won't promise that for the grey and won't change it here.
- The note says build #8 was dropped but not why. If the reason was the color, please say so in your answer below.

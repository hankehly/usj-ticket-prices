# USJ Ticket Prices

Tracks the published prices of Universal Studios Japan tickets over time. Once a day it takes a Snapshot of the price calendars on the official English web ticket store (usjticketing.com) and stores every response untouched, so that price changes the store itself doesn't show can be charted. After each Snapshot it rebuilds one data file, which is all the page reads. The page draws four graphs from it. For now the page runs only on your own computer; it has no public address yet.

This project is not affiliated with Universal Studios Japan or the store's operator.

## Where things are

| Path | What it holds |
| --- | --- |
| `GLOSSARY.md` | The project's vocabulary (Snapshot, Visit Date, Dynamic Pricing and so on) |
| `docs/adr/` | Decisions that would be hard to reverse, and why they were made |
| `src/usj_ticket_prices/` | The Snapshot code and the data file build, which run as AWS Lambda functions |
| `infra/` | The AWS resources, defined with AWS CDK in Python |
| `page/` | The page: a React app in TypeScript, built to static files. There is no backend |
| `tests/` | Tests, which use saved store responses and never touch the network |

Planned work is tracked in GitHub Issues.

## Requirements

- [uv](https://docs.astral.sh/uv/), which installs Python 3.13 and the Python dependencies
- Node.js 22.12 or later, which runs the AWS CDK command and builds the page
- AWS credentials for the target account, for deploying and for downloading the real data file only

## Running the tests

```bash
# The Snapshot code, the data file build and the AWS resources
uv sync
uv run pytest

# The page
cd page
npm install
npm test
```

## Running the page on this computer

Everything here stays on your computer. Nothing is uploaded and no public address is created.

```bash
cd page
npm install   # once
npm run dev   # serves the page at http://localhost:5173 with the sample data
```

The page reads a file named `data.json` from its own address. On your computer, that request is answered from one of two local files:

| Data | Where it comes from | Needs AWS credentials | What it is for |
| --- | --- | --- | --- |
| Sample | `page/sample-data.json`, a made-up data file committed to this repo | No | Seeing every graph filled, plus a Not Listed gap and an Unavailable date |
| Real | `page/real-data.json`, a copy of the current data file. It is gitignored | Yes | Seeing the page as visitors would see it today |

| Command, run in `page/` | What it does |
| --- | --- |
| `npm run dev` | Serves the page with the sample data, reloading as you edit |
| `npm run data:download` | Downloads the current data file from the private site bucket to `page/real-data.json` |
| `npm run dev:real` | Serves the page with the downloaded real data |
| `npm run build` | Builds the static files into `page/dist/`. These are the files that will later be uploaded. The data file is not among them |
| `npm run preview` | Serves the built files at http://localhost:4173 with the sample data |
| `npm run preview:real` | Serves the built files with the downloaded real data |

`npm run data:download` uses the AWS CLI and whichever credentials it finds, for example `AWS_PROFILE=<profile> npm run data:download`. It finds the bucket through the stack's `SiteBucketName` output, so the stack must have been deployed since that output was added.

### What the page shows

Four graphs of the 1 Day Studio Pass price for an Adult, in English or Japanese. The language follows the browser and the visitor can switch.

Above the graphs are three figures: the lowest, median and highest upcoming price, with the Visit Dates that have the lowest and the highest.

| Graph | What it draws |
| --- | --- |
| Upcoming prices | The price of each Visit Date in the latest Snapshot, starting from today. A date with no price, which nearly always means Not Listed, is a gap in the line |
| Price by day of the week | A box plot of Final Prices for each day of the week |
| Change by Lead Time | The average difference from the Opening Price, from the longest Lead Time on the left to one day on the right |
| History of one Visit Date | The price of one Visit Date in each Snapshot. A date picker offers every Visit Date ever observed |

Moving the mouse anywhere over a graph shows a popup for the nearest date, day of the week or Lead Time. On a gap in a line, the popup says why there is no price, for example Not Listed. Under each graph, "How to read this graph" opens a longer explanation.

The Upcoming prices graph and the three figures cover the first of these that has any dates:

| Order | Visit Dates covered |
| --- | --- |
| 1 | Those on or after today in Japan |
| 2 | Every date in the latest Snapshot. This applies when all of them have passed, as it will with the sample data after 2027-01-14 |

The Change by Lead Time graph starts empty and takes about two months to fill:

| The data file's `change_by_lead_time` | What the page shows |
| --- | --- |
| Empty | A note that the graph takes about two months to fill, and no graph |
| At least 1 Lead Time between the longest and 1 day has no figure | The graph, with the same note above it and a gap in the line over the missing Lead Times |
| Every Lead Time from the longest down to 1 day has a figure | The graph alone |

The date picker of the History graph opens on the first of these that exists:

| Order | Visit Date it opens on |
| --- | --- |
| 1 | The nearest observed Visit Date on or after today in Japan |
| 2 | The nearest observed Visit Date on or after the latest Snapshot's date. This applies when every Visit Date has passed, as with the sample data |
| 3 | The last Visit Date observed |

The page always shows the time of the latest Snapshot, its source, and that it is not affiliated with Universal Studios Japan. It uses no logos, images or text from the store, and it never says "sold out", because the data can't establish that.

### Trying out themes and ad placements

Under `npm run dev` and `npm run dev:real`, a bar across the top of the page changes how it looks. The bar is for the owner. It is left out of the built files, with everything it controls, so a visitor always gets the Neutral theme and no ad.

| Control | Choices | What it does |
| --- | --- | --- |
| Theme | Neutral, Stone, Gothic, Chocolate, Matcha, Butter, Y2K | Draws the page in that Astryx theme. Gothic has a dark mode only |
| Mode | System, Light, Dark | Follows the computer's setting, or forces light or dark |
| Fake ads | Off, Light, Medium, Heavy | Draws dashed boxes the size of real ads. Nothing is loaded from an ad network |

The choices are remembered in the browser until changed. Each amount of fake ads fills these places:

| Place | Size on a wide screen | Size on a phone | Light | Medium | Heavy |
| --- | --- | --- | --- | --- | --- |
| Under the header | 728 × 90 | 320 × 100 | Yes | Yes | Yes |
| After the 1st graph | 728 × 90 | 300 × 250 | No | No | Yes |
| After the 2nd graph | 728 × 90 | 300 × 250 | No | Yes | Yes |
| After the 3rd graph | 728 × 90 | 300 × 250 | No | No | Yes |
| At the foot of the page | 970 × 250 | 300 × 250 | Yes | Yes | Yes |
| Beside the page, staying in view | 300 × 600, on screens 1,200 pixels wide or more | Not shown | No | Yes | Yes |
| Pinned to the bottom of the screen | 728 × 90 | 320 × 50 | No | No | Yes |

### The sample data file

`page/sample-data.json` is the real build run over a made-up history in `tests/sample_data.py`, so it always has the shape of a real data file. Every price in it is invented. A test fails if the two drift apart. To write the sample again after a change to the build:

```bash
uv run python -m tests.sample_data
```

### Chart and design libraries

The page uses Astryx, Meta's design system, from the `@astryxdesign/` scope on npm. The unscoped `astryx` package is unrelated; do not install it.

The page ships with the Neutral theme. The other six themes are development-only packages, used by the preview bar above.

The graphs use `@astryxdesign/vega`, which is published only as canary builds that can break between any two versions. It is locked to one exact version in `page/package.json`. Upgrade it on purpose, by changing that version and checking all four graphs.

## Deploying

Everything deploys to the Tokyo region (`ap-northeast-1`) of whichever AWS account your credentials belong to.

```bash
npm install

# Once per AWS account
npx cdk bootstrap -c alert_email=you@example.com

# Each deploy. The address receives failure alerts and is never stored in this repo.
npx cdk deploy -c alert_email=you@example.com
```

AWS sends that address a confirmation email after the first deploy. Alerts are not delivered until you click the link in it.

## How a Snapshot works

- Runs start at 04:00, 07:00 and 10:00 Japan time. A Snapshot belongs to the Japan-time date it ran on.
- A Snapshot is write-once. Each run fetches only what is still missing, so the later runs act as retries and normally make no requests.
- If the Snapshot is still incomplete after the 10:00 run, one alert email is sent.
- Requests to the store are spaced 3 seconds apart and carry a User-Agent that names this project.
- When the store has trouble, it can answer every price calendar with a reply that says success but holds no prices, as it did on 2026-12-03. A normal day also has 1 or 2 empty calendars, for products with nothing on sale, and which products those are changes from day to day. So a run stores a price calendar with prices as soon as it arrives, but holds back an empty one until the end of the run and decides then, looking at all of the day's price calendars, including those stored by the day's earlier runs:

| At the end of the run | What happens to the empty calendars it holds |
| --- | --- |
| Any item of the day is still missing | Not stored. The rest of the day is unknown, so the empty replies may be the start of an outage |
| Nothing is missing, the day has 5 or more price calendars, and more than 50% of them are empty | Not stored. This looks like an outage |
| Anything else | Stored as received |

Empty calendars that are not stored count as missing, so the later runs ask for them again. They are listed as `refused` in the Snapshot's `manifest.json`, and if the day is still incomplete after the 10:00 run, the alert email says they came back empty.

One case is not caught. If the day's first run stores most calendars and a few time out, and a later run fetches those few during an outage, their empty replies are stored, because the day as a whole is mostly full. A product whose calendar empties overnight is too common, about once every few days, to treat as a failure on its own.

## How the data file is built

- A Snapshot run that stored anything starts a build. The build reads every stored Snapshot and writes `data.json` to the bucket the page is served from. That bucket is private; the stored responses never leave their own bucket.
- The stored responses are the source of truth. Building again over the same Snapshots gives the same file, so the file can be rebuilt at any time. To rebuild by hand, invoke the function named in the stack's `BuildDataFileFunctionName` output:

  ```bash
  aws lambda invoke --function-name <BuildDataFileFunctionName> --region ap-northeast-1 /dev/stdout
  ```

- The build passes over a stored Snapshot whose 1 Day Studio Pass calendar is empty and whose price calendars, taken together, look like an outage: 5 or more price calendars, more than 50% of them empty. That day then counts as a day with no Snapshot, rather than one on which every Visit Date is Not Listed. This covers 2026-12-03, which was stored before runs refused such calendars, and nothing stored needs deleting.
- If a build crashes, the alert address gets an email.
- The stack's `SiteBucketName` output names the bucket the file is written to.

The file covers one price series: the 1 Day Studio Pass for an Adult, in yen.

| Field | What it holds |
| --- | --- |
| `latest_snapshot` | The latest Snapshot's `date` (Japan time) and `taken_at`, the UTC time its price calendar was fetched |
| `upcoming_prices` | One entry per day from the latest Snapshot's date to the latest Visit Date any Snapshot has listed: `visit_date`, `state`, `price` |
| `final_prices` | The Final Price of every Visit Date ever observed, with its `weekday` (1 is Monday, 7 is Sunday). For a Visit Date still in the calendar this is its latest price |
| `change_by_lead_time` | For each `lead_time` of one day or more, longest first: `average_change`, the average difference from the Opening Price, and `visit_dates`, how many Visit Dates the average covers |
| `histories` | For every Visit Date ever observed, its `state`, `price` and the store's `sku_id` behind that price, in each Snapshot whose calendar reached it |
| `flags.sku_changes` | Each time the store's SKU behind the Guest Type differed from the Snapshot before. The price series carries on regardless |
| `flags.sku_conflicts` | Each Visit Date on which the store's data did not settle which SKU prices the Guest Type, with the SKUs involved |

A `state` is one of:

| State | Meaning |
| --- | --- |
| `available` | Listed and purchasable |
| `unavailable` | In the calendar but marked not purchasable (Unavailable), or in the calendar with no price for the Guest Type, in which case the price is `null`. The store's price is passed on but is left out of the Final Price, the Opening Price and the change by Lead Time |
| `not_listed` | Missing from the calendar, although this or an earlier Snapshot listed a date at least as late (Not Listed). The price is `null` |
| `sku_conflict` | Two SKUs were priced for the Guest Type, or the one SKU priced is a hidden SKU whose label and type code name different Guest Types. No price is picked, so the price is `null` |

A Guest Type is the label the store gives an SKU ("Adult"), not the SKU's id.

The Opening Price of a Visit Date is known only when the Snapshot of the day before was taken and did not list it. Every other Visit Date is left out of `change_by_lead_time`: those already listed in the very first Snapshot, and those that first appear right after a day with no Snapshot.

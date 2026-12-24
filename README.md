# Metro Economy

Compare the labour markets of two Canadian census metropolitan areas using seven published indicators and five calculations from Statistics Canada’s monthly Labour Force Survey. [Open Metro Economy](https://coolcode.ca/metroeconomy/).

<!-- coolcode:guide -->
Compare Halifax with Vancouver or Abbotsford–Mission. Select employment minus population growth to see whether employment kept pace with the survey population aged 15 and older. Compare annual growth in employment, population and the labour force, or chart how many people were outside the labour force. In Summer jobs, compare August across years for returning students in Canada and New Brunswick. Check employment and participation alongside unemployment.
<!-- /coolcode:guide -->

[Browse employment statistics by metro area](https://coolcode.ca/metroeconomy/cities/). The offline Pages build writes a dated HTML result for each qualifying record and lists it in the project sitemap. New records are published with the next successful data build.

## Summer jobs

[Explore student summer employment](https://coolcode.ca/metroeconomy/summer/) for ages 15–24. Choose a month from May through August, two groups and provinces, and one of three rates. The year slider and arrows move through the same month in successive years. The first capture covers 1977 through 2026. Open the values table for standard errors and use the CSV for all three indicators.

[Statistics Canada, table 14-10-0286-03](https://www150.statcan.gc.ca/t1/tbl1/en/tv.action?pid=1410028603) supplies unadjusted single-month rates, all genders combined. Canada excludes the territories. Returning students studied full time in March and planned to return full time in the fall. Other students studied full time in March but were unsure or did not plan to return full time. Full-time students include both groups. The broader all-youth series includes non-students. These populations can overlap. The figures include jobs that started before the summer. They cannot measure the chance of receiving a particular job offer.

The unemployment rate uses the labour force as denominator. Participation and employment rates use the selected population. Each change subtracts the published rate for the same month one year earlier. Suppressed, unreliable and missing cells stay separate from numeric zero. We retain Statistics Canada flags and published standard errors for rates and year-over-year changes. Missing errors remain blank. Smaller samples may produce volatile estimates. Use caution spanning the 2006 processing changes. The survey moved from sex to gender in 2022. No significance test is implied.

The [summer archive index](https://coolcode.ca/metroeconomy/data/summer.json) links to each distinct saved version. A changed historical value creates a new file. Earlier editions remain selectable and their share links stay reproducible. Each edition loads as one public file. Download generation and comparison happen in the browser. The fragment of a comparison URL includes both locations, groups, month, indicator, year and edition.

## Expand or customize

1. Edit the four defaults in the root summer.json to specify the first province, first student group, second province and second group. For example, use `["Alberta","Returning students","Ontario","Non-students"]`. All available locations and groups are selectable regardless of presets. Source URLs, the first year and summer months are configured alongside those choices.
2. Run `python3 scripts/summer.py` from the root. This streams selected observations from the complete [official ZIP](https://www150.statcan.gc.ca/n1/tbl/csv/14100286-eng.zip) and verifies the schema, history, coverage and quality flags. Run `python3 scripts/summer.py --zip PATH` to replay a local archive without advancing the online check date. A failed check leaves the previous archive intact.
3. Keep this command after scripts/collect.py in the Friday refresh workflow. Include both web/data/summer.json and web/data/summer/ in the data commit. Verify the summer checked field separately from the metro check timestamp. Keep the existing manual trigger, schedule guard and independent watchdog.
4. Run the tests and build below, plus `python3 tests/browser_smoke.py` with Chromium and tests/browser-requirements.txt installed. Preview `python3 -m http.server 8000 --directory dist`. Commit the reviewed changes without dist/, verifying both author and committer email for Jeffrey Dyer as 911357+jsdyer@users.noreply.github.com. Push to main, verify Pages at /metroeconomy/summer/ and check the [hub lifecycle](https://github.com/jsdyer/jsdyer.github.io/blob/main/docs/tool-lifecycle.md), including catalogue, guide, sitemap and monitoring.

## Inspecting a month

Select a pair of metro areas, an indicator and a history length. Tap the chart, drag the slider or use the month arrows to compare both estimates for any period in view. The gap subtracts the second metro from the first, in people or percentage points. A missing or suppressed estimate leaves the difference unavailable. **Show this row** opens the corresponding entry in the monthly table.

The comparison link includes the inspected month as `at=YYYY-MM` when it differs from the end of the chart. Older links still open on the last month of the selected window. Changing the period ending resets the slider to that month. Inspecting an earlier point leaves the full download and the tables under **All indicators** at the original period ending.

## Reading the figures

CoolCode calculates the population outside the labour force by subtraction. Annual growth is 100 times the ratio to the same period a year earlier minus 100. The gap subtracts population growth from employment growth before rounding to one decimal place. Negative growth remains visible. Missing inputs and zero growth denominators yield unavailable results. A suppressed input propagates suppression. The chart CSV labels calculated values. The complete source CSV retains the seven original series. Calculations run locally on each refreshed snapshot. Changing inputs updates the share URL and fetches the selected public metro files. No account or local preferences are needed.

Statistics Canada publishes seasonally adjusted three-month moving averages. The October estimate summarizes August through October. Consecutive estimates share two months. Year-over-year changes compare the selected period with the same ending month a year earlier.

Employment, unemployment, labour force and population are estimated numbers of people. The population base is people 15 and older in the survey population. Employment and participation rates use that population as their denominator. The unemployment rate uses the labour force. A change from 6% to 7% is one percentage point. Smaller changes can reflect sampling variability. The app reports descriptive differences, without a test of statistical significance. The geography is the full metropolitan area on 2021 boundaries, which can include neighbouring municipalities. The app flags areas for which Statistics Canada cautions about smaller samples before September 2025.

## Source and reuse

[Statistics Canada, Table 14-10-0459-01](https://doi.org/10.25318/1410045901-eng), Labour force characteristics by census metropolitan area, three-month moving average, seasonally adjusted. Distributed under the [Statistics Canada Open Licence](https://www.statcan.gc.ca/en/reference/licence). The original CSV stores counts in thousands, rounded to the nearest hundred people. Metro Economy converts the unit to people and retains the published percentage precision. Missing and suppressed estimates have no numeric value in the download. Source flags appear in the status column. The source may revise past estimates.

## Collection and publishing

The checked-in snapshot makes the explorer usable immediately. The refresh workflow checks the official bulk ZIP each Friday and replaces the snapshot when an observation, coverage or metadata changes. The recorded retrieval date belongs to the saved edition. `data/summary.json.checked_at` records each successful online source check, including unchanged data, and is used by the watchdog. Older snapshots use their known retrieval day at midnight UTC until the next online check; offline builds never substitute the current time. A changed snapshot triggers the Pages build, including the [complete CSV](https://coolcode.ca/metroeconomy/data/metro-economy.csv) and structured dataset metadata. A failed download leaves the published site in place.

Run `python3 scripts/collect.py` to retrieve the current release, or pass `--zip PATH` to process a saved official archive. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests`, and `python3 scripts/build.py` before publishing `dist/`.

<!-- schedule-reliability -->
## Schedule reliability

Public GitHub repositories can have scheduled workflows disabled after 60 days of inactivity. A separate weekly [schedule guard](.github/workflows/schedule-guard.yml) calls GitHub's enable-workflow API for an explicit list of refresh workflows and itself. It can restore workflows disabled for inactivity, preserves manually disabled workflows, and runs independently of collection failures.

This is an interim mitigation, not a scheduling guarantee: GitHub does not document active-workflow renewal as a permanent exemption, and scheduled runs can be delayed or dropped. The independent scheduler on our Linux server triggers overdue refreshes and checks published freshness; its code and current target list live in [the hub repository](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog). The guard does not collect data, create dummy commits, or change source/check timestamps; successful collection and published data freshness still need monitoring.
<!-- /schedule-reliability -->

Source requests are bounded by time and size. If the primary HTTPS client has a transport error or a 403/429/server response, the collector tries the same public URL with curl (installed on GitHub runners; optional locally). TLS verification remains enabled. A successful download and the existing data validation must both pass before a successful check is recorded. If both fail, the previous publication keeps its original dates.

Metro profiles derive the latest rate, year-over-year percentage-point change and 13-period chart from the same published edition as the comparison. Suppressed or missing observations have no bar and retain their labels in the monthly table. Selecting another metro carries both cities and the ending month into the explorer.

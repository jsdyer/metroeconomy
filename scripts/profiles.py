"""Publish Statistics Canada labour market results for each census metropolitan area."""
from html import escape
import json
from datetime import datetime
from result_pages import link, publish, table


def figure(value, index):
    if not isinstance(value, (int, float)):
        return "Suppressed" if value == "x" else "Unavailable"
    return f"{value:.1f}%" if index < 3 else f"{value:,}"


def comparison(metros, code, month, name):
    preferred = "205" if code == "933" else "933"
    choices = []
    for city in sorted(metros, key=lambda m: m["name"]):
        if city["id"] == code:
            continue
        selected = ' selected' if city["id"] == preferred else ''
        choices.append(f'<option value="{escape(city["id"])}"{selected}>{escape(city["name"])}</option>')
    if not choices:
        return ''
    return (f'<form action="../../" class="compare"><input type="hidden" name="left" value="{escape(code)}">'
            f'<input type="hidden" name="month" value="{escape(month)}">'
            f'<label for="right">Compare {escape(name)} with</label>'
            f'<select id="right" name="right">{"".join(choices)}</select>'
            '<button>Compare metro areas</button></form>')


def trend(series, months):
    # Keep suppressed observations visible as gaps, including at either endpoint.
    recent = list(reversed(months[:13]))
    peak = max([series[m][0] for m in recent if isinstance(series[m][0], (float, int))] + [1])
    bars = []
    for month in recent:
        rate = series[month][0]
        height = rate * 100 / peak if isinstance(rate, (float, int)) else 0
        bars.append(f'<span><i style="height:{height:.3f}%"></i></span>')
    return ('<figure><figcaption>Unemployment rate by period ending month</figcaption>'
            '<div class="bars" aria-hidden="true">' + ''.join(bars) + '</div>'
            f'<div class="ends"><span>{escape(recent[0])}</span><span>{escape(recent[-1])}</span></div>'
            f'<small>Scale from 0 to {peak:.1f}%. Each bar covers three months. '
            '<a href="#monthly">Read the monthly values</a>.</small></figure>')


def publish_profiles(stage, tool):
    data = stage / "data"
    edition = json.loads((data / "summary.json").read_text())
    records = []
    for metro in edition["metros"]:
        code, name = metro["id"], metro["name"]
        series = json.loads((data / (code + ".json")).read_text())
        months = sorted(series, reverse=True)
        if not months or not any(isinstance(x, (int, float)) for row in series.values() for x in row):
            continue
        month, measures = months[0], edition["measures"]
        year, part = month.split("-")
        past = f"{int(year) - 1}-{part}"
        latest = series[month]
        previous = series.get(past, [None] * len(measures))
        title = f"{name} unemployment rate and employment statistics"
        ending = datetime.strptime(month, "%Y-%m").strftime("%B %Y")
        intro = f"Labour Force Survey estimates for the {name} metropolitan area in {metro['province']} cover the three months ending {ending}."
        if isinstance(latest[0], (int, float)):
            intro = (f"The {name} metro unemployment rate was {figure(latest[0], 0)} "
                     f"for the three months ending {ending}, seasonally adjusted.")
            if isinstance(previous[0], (int, float)):
                delta = round(latest[0] - previous[0], 1)
                if delta:
                    direction = 'higher' if delta > 0 else 'lower'
                    unit = 'point' if abs(delta) == 1 else 'points'
                    intro += f" That was {abs(delta):.1f} percentage {unit} {direction} than a year earlier."
                else:
                    intro += " The published rate was the same a year earlier."
        rows = [(label, figure(latest[i], i), figure(previous[i], i)) for i, label in enumerate(measures)]
        body = comparison(edition["metros"], code, month, name) + trend(series, months)
        body += table("Seasonally adjusted three-month averages", ["Indicator", month, past], rows)
        rows = [(m, figure(series[m][0], 0), figure(series[m][3], 3)) for m in months[:13]]
        body += '<section id="monthly">' + table("Recent labour market history", ["Period ending", "Unemployment rate", "Employed people"], rows) + '</section>'
        body += (f'<h2>Reading these estimates</h2><p>The geography covers the full census metropolitan area. '
                 f'Consecutive estimates share two months. The survey population is aged 15 and older. The unemployment rate divides the number unemployed by the labour force. '
                 f'The source can revise earlier estimates. Snapshot retrieved {escape(edition["retrieved"])}.</p>')
        if metro.get("smallSample"):
            body += '<p>Statistics Canada flags greater sampling variability for this area before September 2025.</p>'
        body += '<p>' + link(edition["source"], "Statistics Canada table 14-10-0459-01") + ' · '
        body += link('https://www.statcan.gc.ca/en/reference/licence', 'Statistics Canada Open Licence') + '</p>'
        body += '<p>' + link('/wagewindow/', 'Compare a wage change with provincial inflation') + '</p>'
        records.append((code, name, title, intro, body))
    publish(stage, tool, "cities", "Canadian unemployment and employment statistics by metro area",
            "Choose a census metropolitan area for its employment estimates, unemployment rate and year-over-year comparison.", records)

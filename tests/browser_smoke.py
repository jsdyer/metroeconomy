"""Exercise the built starter at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "example-tool")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch()
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/")
                page.locator("#cards h3").first.wait_for()
                assert page.locator("#cards h3").all_text_contents() == ["Halifax", "Vancouver"]
                page.select_option("#right", "932")
                page.select_option("#month", "2025-10")
                page.select_option("#metric", "3")
                page.locator("#cards h3").filter(has_text="Abbotsford-Mission").wait_for()
                page.wait_for_function("document.querySelector('#definition').textContent.includes('employed people')")
                assert "month=2025-10" in page.locator("#share").get_attribute("href")
                page.locator("#prev").click()
                assert "at=2025-09" in page.locator("#share").get_attribute("href")
                assert page.locator("#month").input_value() == "2025-10"
                page.reload()
                page.locator("#legend strong").first.wait_for()
                assert page.locator("#cursor").input_value() == "58"
                page.locator("#view-row").click()
                current = page.locator('#history [aria-current="true"]')
                assert current.locator("td").all_text_contents() == page.locator("#legend strong").all_text_contents()
                assert current.locator("th").inner_text() == page.locator("#period").inner_text()
                page.locator("#cursor").press("End")
                assert "at=" not in page.locator("#share").get_attribute("href")
                assert page.locator("#next").is_disabled()
                with page.expect_download() as captured:
                    page.locator("#download").click()
                assert "932" in captured.value.suggested_filename
                assert page.locator("#history tr").count() == 60
                page.locator(".measure").last.click()
                assert page.locator("#metric").input_value() == "11"
                assert "percentage points" in page.locator("#definition").inner_text()
                assert "pp" in page.locator("#history tr").first.text_content()
                assert page.get_by_text("Report an issue").count() == 1
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                page.select_option("#month", "2011-01")
                assert page.locator("#cursor").is_disabled()
                assert page.locator("#gap").inner_text() == "Unavailable"
                assert page.locator("#chart svg").count() == 0
                page.set_viewport_size({"width":320,"height":800})
                page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/cities/933/")
                assert page.locator(".bars i").count() == page.locator("#monthly tbody tr").count()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.select_option("#right","932")
                page.locator(".compare button").click()
                page.locator("#cards h3").filter(has_text="Abbotsford-Mission").wait_for()
                assert page.locator("#left").input_value()=="933"
                page.locator("header nav a[href='./summer/']").click()
                page.locator("#results strong").first.wait_for()
                page.select_option("#edition","0")
                page.select_option("#month","08")
                page.select_option("#year","2026")
                assert page.locator("#results strong").first.inner_text()=="15.6%"
                page.click("#prev")
                assert page.locator("#results strong").first.inner_text()=="16.9%"
                page.select_option("#a","Alberta")
                page.select_option("#first","Other students")
                page.select_option("#month","06")
                page.select_option("#year","1981")
                assert "Suppressed" in page.locator("#results").inner_text()
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.locator("#cards button").nth(1).click()
                assert page.locator("#metric").input_value()=="1"
                page.reload()
                page.locator("#results strong").first.wait_for()
                assert page.locator("#a").input_value()=="Alberta"
                with page.expect_download() as result:
                    page.locator("#download").click()
                assert "Other students" in result.value.path().read_text()
                for width in [390,1280]:
                    page.set_viewport_size({"width":width,"height":1050})
                    page.goto(f"http://127.0.0.1:{server.server_port}/example-tool/summer/")
                    page.reload()
                    page.locator("#chart svg").wait_for()
                    page.evaluate("scrollTo(0,0)")
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    page.screenshot(path=str(screenshots / f"summer{width}.png"))
                assert not errors, errors
                browser.close()
            print("Browser checks passed: project subpath, city and month change, indicator, sharing, CSV and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()

"""Interactive Portal Connector & Scheduled Naukri Profile Refresher for ApexHunter."""

from __future__ import annotations

import argparse
import asyncio
from datetime import datetime
from pathlib import Path
import yaml
from playwright.async_api import async_playwright


def load_config(config_path: str = "config.yaml") -> dict:
    with open(config_path, "r", encoding="utf-8") as fh:
        return yaml.safe_load(fh)


async def authenticate_portal(portal_name: str, cfg: dict) -> None:
    portal_cfg = cfg["portals"]["sessions"][portal_name]
    profile_dir = Path(cfg["portals"]["browser_profile_dir"]) / portal_name
    storage_path = Path(portal_cfg["storage_state"])
    profile_dir.mkdir(parents=True, exist_ok=True)
    storage_path.parent.mkdir(parents=True, exist_ok=True)

    print(f"\n[ApexHunter] Launching visible Chromium for '{portal_name}'...")
    print("[ApexHunter] Complete login + 2FA/OTP manually, then press ENTER here to save session.")

    async with async_playwright() as pw:
        context = await pw.chromium.launch_persistent_context(
            user_data_dir=str(profile_dir),
            headless=False,
            viewport={"width": 1280, "height": 840},
            args=["--disable-blink-features=AutomationControlled"],
        )
        page = context.pages[0] if context.pages else await context.new_page()
        await page.goto(portal_cfg["login_url"], wait_until="domcontentloaded")

        await asyncio.to_thread(input, f"Press ENTER once logged into {portal_name}: ")
        await context.storage_state(path=str(storage_path))
        print(f"[ApexHunter] Saved authenticated session -> {storage_path}")
        await context.close()


async def refresh_naukri_profile(cfg: dict) -> dict:
    """Headless Naukri resume-headline save to boost recruiter search ranking."""
    naukri_cfg = cfg["portals"]["sessions"]["naukri"]
    storage_path = Path(naukri_cfg["storage_state"])
    if not storage_path.exists():
        return {"ok": False, "error": "naukri_auth.json missing; run connect_portals.py --portal naukri"}

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context(storage_state=str(storage_path))
        page = await context.new_page()
        await page.goto(naukri_cfg["profile_url"], wait_until="networkidle")

        edit_btn = page.locator("span.edit.icon, [data-testid='resume-headline-edit']").first
        if await edit_btn.count() > 0:
            await edit_btn.click()
            save_btn = page.get_by_role("button", name="Save").first
            await save_btn.click()
            await page.wait_for_timeout(1500)
            await context.storage_state(path=str(storage_path))
            await browser.close()
            return {"ok": True, "refreshed_at": datetime.now().isoformat()}

        await browser.close()
        return {"ok": False, "error": "Session expired or headline selector changed; re-authenticate."}


async def main() -> None:
    parser = argparse.ArgumentParser(description="ApexHunter Playwright Portal Connector")
    parser.add_argument("--portal", choices=["naukri", "linkedin", "indeed", "cutshort"])
    parser.add_argument("--all", action="store_true", help="Authenticate all 4 portals sequentially")
    parser.add_argument("--refresh-naukri", action="store_true", help="Run Naukri profile refresh job")
    args = parser.parse_args()

    cfg = load_config()
    if args.refresh_naukri:
        print(await refresh_naukri_profile(cfg))
        return

    targets = ["naukri", "linkedin", "indeed", "cutshort"] if args.all else [args.portal]
    for portal in [p for p in targets if p]:
        await authenticate_portal(portal, cfg)


if __name__ == "__main__":
    asyncio.run(main())

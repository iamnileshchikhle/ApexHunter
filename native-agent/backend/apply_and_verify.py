"""Playwright Application Submitter & Proof-of-Application Verifier for ApexHunter."""

from __future__ import annotations

import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from playwright.async_api import async_playwright

PROOFS_DIR = Path("./proofs")
PROOFS_DIR.mkdir(parents=True, exist_ok=True)
DATA_DIR = Path("./data")
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = str(DATA_DIR / "apexhunter_checkpoints.sqlite")

CONFIRMATION_SELECTORS = {
    "naukri": "text=/successfully applied|applied to/i",
    "linkedin": "text=/application sent|applied/i",
    "cutshort": "text=/application sent|applied successfully/i",
    "indeed": "text=/application submitted|your application has been submitted/i",
}

APPLIED_HISTORY_URLS = {
    "naukri": "https://www.naukri.com/myapply/historypage",
    "linkedin": "https://www.linkedin.com/my-items/saved-jobs/?cardType=APPLIED",
    "cutshort": "https://cutshort.io/profile/applications",
    "indeed": "https://myjobs.indeed.com/applied",
}


def init_audit_db(db_path: str = DB_PATH) -> None:
    with sqlite3.connect(db_path) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS application_proofs (
                job_id TEXT PRIMARY KEY,
                portal TEXT NOT NULL,
                company TEXT NOT NULL,
                title TEXT NOT NULL,
                job_url TEXT NOT NULL,
                applied_history_url TEXT NOT NULL,
                target_ctc_lpa REAL NOT NULL,
                confirmation_text TEXT NOT NULL,
                screenshot_path TEXT NOT NULL,
                submitted_at_utc TEXT NOT NULL
            )
            """
        )


async def submit_and_verify(
    job_id: str,
    portal: str,
    company: str,
    title: str,
    job_url: str,
    storage_state_path: str,
    target_ctc_lpa: float,
    notice_days: int,
    resume_pdf: str,
) -> dict:
    """Opens canonical job URL, injects CTC/notice/resume, verifies confirmation DOM, and captures PNG proof."""
    init_audit_db()
    screenshot_path = PROOFS_DIR / f"{job_id}_submitted.png"

    async with async_playwright() as pw:
        browser = await pw.chromium.launch(headless=True)
        context = await browser.new_context(storage_state=storage_state_path)
        page = await context.new_page()

        resp = await page.goto(job_url, wait_until="domcontentloaded", timeout=30000)
        if not resp or resp.status >= 400:
            await browser.close()
            return {"verified": False, "error": f"Listing unreachable (HTTP {resp.status if resp else 'N/A'})"}

        ctc_input = page.locator("input[name*='ctc' i], input[placeholder*='expected' i]").first
        if await ctc_input.count() > 0:
            await ctc_input.fill(f"{target_ctc_lpa:.1f}")

        notice_input = page.locator("input[name*='notice' i]").first
        if await notice_input.count() > 0:
            await notice_input.fill(str(notice_days))

        file_input = page.locator("input[type='file']").first
        if await file_input.count() > 0 and Path(resume_pdf).exists():
            await file_input.set_input_files(resume_pdf)

        submit_btn = page.get_by_role("button", name="Submit").or_(
            page.get_by_role("button", name="Apply")
        ).first
        await submit_btn.click()

        confirm_locator = page.locator(CONFIRMATION_SELECTORS[portal.lower()]).first
        await confirm_locator.wait_for(state="visible", timeout=15000)
        confirmation_text = (await confirm_locator.inner_text()).strip()

        await page.screenshot(path=str(screenshot_path), full_page=False)
        await browser.close()

    submitted_at = datetime.now(timezone.utc).isoformat()
    history_url = APPLIED_HISTORY_URLS[portal.lower()]

    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO application_proofs VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                job_id,
                portal,
                company,
                title,
                job_url,
                history_url,
                target_ctc_lpa,
                confirmation_text,
                str(screenshot_path),
                submitted_at,
            ),
        )

    return {
        "verified": True,
        "confirmation_text": confirmation_text,
        "screenshot_path": str(screenshot_path),
        "applied_history_url": history_url,
        "submitted_at_utc": submitted_at,
    }

import os,pwd,re
from pathlib import Path
def launch(pw,extra=None):
    # Playwright creates and discards a separate temporary profile per launch.
    # Read this installation's revision without launching the Chromium browser.
    rev=next((m.group(1) for part in Path(pw.chromium.executable_path).parts
              if (m:=re.fullmatch(r'chromium-(\d+)',part))),None)
    if not rev:
        raise SystemExit('Missing Playwright Chromium revision. No browser fallback allowed.')
    base=Path(pwd.getpwuid(os.getuid()).pw_dir)
    exe=base/f'Library/Caches/ms-playwright/chromium_headless_shell-{rev}/chrome-headless-shell-mac-arm64/chrome-headless-shell'
    if not exe.is_file() or not os.access(exe,os.X_OK):
        raise SystemExit('Playwright Chromium Headless Shell missing. No browser fallback allowed.')
    return pw.chromium.launch(executable_path=str(exe),headless=True,args=['--use-mock-keychain','--disable-background-networking','--disable-sync','--disable-component-update']+(extra or []))

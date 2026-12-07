#!/usr/bin/env python3
"""ONE Chromium resolver for the handbook's Playwright scripts (26post R10).

The Python twin of test/visual/chromium-path.cjs (cycle 26 F74), which fixed the
same defect for the visual matrix's scripts but never reached this folder:
make_review_pdfs.py looked for `chromium-<build>/chrome-linux/chrome`, while the
Claude Code web container installs `chrome-linux64/` — so in the one place
Chromium is pre-installed the review PDFs could not be printed without setting
CHROMIUM by hand, and the other launching scripts (validate_render.py,
check_svg_fit.py, rasterize_diagrams.py, packet_diagrams.py) had no fallback
at all.

Resolution order, the JS resolver's plus this folder's older override:
  CHROMIUM_PATH (the visual scripts' name) → CHROMIUM (make_review_pdfs.py's,
  kept) → the newest `chromium-<build>` under PLAYWRIGHT_BROWSERS_PATH, then
  /opt/pw-browsers, in either layout → None, which leaves Playwright its own
  managed download.

`launch(p, **kw)` tries Playwright's own browser first, as make_review_pdfs.py
always did, and only then the resolved one. `--check` runs the self-test (CI).
"""
import os
import re
import sys

# Newest layout first: Chrome for Testing ships `chrome-linux64/`, older
# Playwright builds `chrome-linux/`.
CHROME_DIRS = ("chrome-linux64", "chrome-linux")
DEFAULT_ROOT = "/opt/pw-browsers"


def chromium_path(env=None, exists=None, listdir=None):
    """The Chromium binary to launch, or None. The environment and the two
    filesystem reads are parameters so the self-test can drive every branch."""
    env = os.environ if env is None else env
    exists = os.path.isfile if exists is None else exists
    listdir = os.listdir if listdir is None else listdir
    for key in ("CHROMIUM_PATH", "CHROMIUM"):
        if env.get(key):
            return env[key]
    roots = [r for r in (env.get("PLAYWRIGHT_BROWSERS_PATH"), DEFAULT_ROOT) if r]
    for root in dict.fromkeys(roots):
        try:
            names = listdir(root)
        except OSError:
            continue   # root absent — keep looking
        # NUMERIC order: a plain sort puts chromium-999 after chromium-1243.
        builds = sorted((n for n in names if re.fullmatch(r"chromium-\d+", n)),
                        key=lambda n: int(n[9:]), reverse=True)
        for build in builds:
            for d in CHROME_DIRS:
                exe = os.path.join(root, build, d, "chrome")
                if exists(exe):
                    return exe
    return None


def launch(p, **kw):
    """p.chromium.launch(**kw), falling back to the resolved pre-installed build
    when Playwright has no browser of its own here. An explicit override is used
    first, so it always wins."""
    if os.environ.get("CHROMIUM_PATH") or os.environ.get("CHROMIUM"):
        return p.chromium.launch(executable_path=chromium_path(), **kw)
    try:
        return p.chromium.launch(**kw)
    except Exception:
        exe = chromium_path()
        if not exe:
            raise
        return p.chromium.launch(executable_path=exe, **kw)


def _self_test():
    def run(env, tree):
        files, dirs = tree.get("files", set()), tree.get("dirs", {})
        def listdir(d):
            if d not in dirs:
                raise FileNotFoundError(d)
            return dirs[d]
        return chromium_path(env, lambda f: f in files, listdir)

    assert run({"CHROMIUM_PATH": "/x/chrome", "CHROMIUM": "/y/chrome"}, {}) == "/x/chrome", "CHROMIUM_PATH wins"
    assert run({"CHROMIUM": "/y/chrome"}, {}) == "/y/chrome", "CHROMIUM, this folder's older name, still works"
    # THE REGRESSION: the web container's layout.
    c64 = {"dirs": {"/opt/pw-browsers": ["chromium", "chromium-1243", "chromium_headless_shell-1243", "ffmpeg-1011"]},
           "files": {"/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"}}
    assert run({}, c64) == "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"
    old = {"dirs": {"/opt/pw-browsers": ["chromium-1100"]}, "files": {"/opt/pw-browsers/chromium-1100/chrome-linux/chrome"}}
    assert run({}, old) == "/opt/pw-browsers/chromium-1100/chrome-linux/chrome", "the older layout still resolves"
    two = {"dirs": {"/opt/pw-browsers": ["chromium-999", "chromium-1243"]},
           "files": {"/opt/pw-browsers/chromium-999/chrome-linux/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"}}
    assert run({}, two) == "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "the newest build, by number"
    hollow = {"dirs": {"/opt/pw-browsers": ["chromium-999", "chromium-1243"]},
              "files": {"/opt/pw-browsers/chromium-999/chrome-linux/chrome"}}
    assert run({}, hollow) == "/opt/pw-browsers/chromium-999/chrome-linux/chrome", "a build with no binary falls through"
    env = {"PLAYWRIGHT_BROWSERS_PATH": "/cache"}
    assert run(env, c64) == "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome", "an absent first root is skipped"
    both = {"dirs": {"/cache": ["chromium-1300"], "/opt/pw-browsers": ["chromium-1243"]},
            "files": {"/cache/chromium-1300/chrome-linux64/chrome", "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"}}
    assert run(env, both) == "/cache/chromium-1300/chrome-linux64/chrome", "PLAYWRIGHT_BROWSERS_PATH is tried first"
    assert run({}, {}) is None, "nothing found → None (Playwright's own download)"
    assert run({}, {"dirs": {"/opt/pw-browsers": ["chromium", "chromium_headless_shell-1243"]}}) is None, \
        "a symlink or a headless shell is not a chromium-<build> directory"

    # Every script here that launches Chromium goes through launch() — derived
    # from the folder, so a new script cannot keep its own copy.
    here = os.path.dirname(os.path.abspath(__file__))
    launching = []
    for f in sorted(os.listdir(here)):
        if not f.endswith(".py") or f == os.path.basename(__file__):
            continue
        src = open(os.path.join(here, f), encoding="utf-8").read()
        if re.search(r"chromium\.launch\(", src) or re.search(r"\blaunch\(p\b", src):
            launching.append(f)
            assert not re.search(r"chromium\.launch\(", src), f + " launches Chromium itself — use chromium_path.launch(p)"
            assert not re.search(r"chrome-linux", src), f + " names a browser directory — chromium_path.py is the one place"
            assert re.search(r"^from chromium_path import launch\b", src, re.M), f + " imports chromium_path.launch"
    assert {"make_review_pdfs.py", "validate_render.py", "check_svg_fit.py",
            "rasterize_diagrams.py", "packet_diagrams.py"} <= set(launching), \
        "the launching scripts were found (non-vacuous): " + ", ".join(launching)
    print("chromium_path selftest ok (%d launching scripts)" % len(launching))


if __name__ == "__main__":
    if "--check" in sys.argv:
        _self_test()
    else:
        print(chromium_path() or "(none found — Playwright would use its own download)")

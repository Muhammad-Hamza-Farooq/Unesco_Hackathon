#!/usr/bin/env python3
"""
VORA-Global — one-click demo launcher.

Starts the Next.js dev server and opens the app in your browser.

Usage:
    python run.py

Requirements:
    - Node.js + npm installed
    - Run once from the project folder; it will install deps if needed.
"""

import os
import subprocess
import sys
import time
import webbrowser
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parent
URL = "http://localhost:3000"


def sh(cmd):
    """Run a command in the project dir, streaming output. Returns exit code."""
    print(f"\n>>> {cmd}\n")
    return subprocess.call(cmd, cwd=PROJECT_DIR, shell=True)


def npm_cmd():
    """npm is a .cmd shim on Windows; shell=True handles it, but be explicit."""
    return "npm.cmd" if os.name == "nt" else "npm"


def main():
    npm = npm_cmd()

    # 1. Make sure dependencies are installed.
    if not (PROJECT_DIR / "node_modules").exists():
        print("node_modules not found — installing dependencies (first run only)...")
        if sh(f"{npm} install") != 0:
            sys.exit("npm install failed. Is Node.js installed? -> https://nodejs.org")

    # 2. Soft env checks (voice check prefers local voice_service.py / HF first).
    env_file = PROJECT_DIR / ".env.local"
    if env_file.exists():
        text = env_file.read_text(encoding="utf-8", errors="ignore")
        has_voice_url = any(
            line.strip().startswith("VOICE_SERVICE_URL=") and "=" in line and line.split("=", 1)[1].strip()
            for line in text.splitlines()
            if not line.strip().startswith("#")
        )
        has_hf = any(
            line.strip().startswith("HF_API_KEY=") and line.split("=", 1)[1].strip()
            for line in text.splitlines()
            if not line.strip().startswith("#")
        )
        has_eleven = any(
            line.strip().startswith("ELEVENLABS_API_KEY=") and line.split("=", 1)[1].strip()
            for line in text.splitlines()
            if not line.strip().startswith("#")
        )
        if not (has_voice_url or has_hf or has_eleven):
            print(
                "\n[!] No voice-check provider configured (VOICE_SERVICE_URL / HF_API_KEY /\n"
                "    ELEVENLABS_API_KEY). Authenticity card may show unavailable.\n"
                "    Socratic analysis still works.\n"
            )
    else:
        print("\n[!] No .env.local found — AI features may be limited.\n")

    # 3. Start the offline voice-authenticity model service (no API key).
    voice_proc = None
    if (PROJECT_DIR / "voice_service.py").exists():
        print("\nStarting offline voice model service (first load can take ~1 min)...")
        voice_proc = subprocess.Popen(
            [sys.executable, "-u", "voice_service.py"], cwd=PROJECT_DIR
        )
    else:
        print("\n[!] voice_service.py not found — voice check will show 'unavailable'.")

    # 4. Open the browser shortly after the web server boots.
    def open_browser_later():
        time.sleep(5)
        print(f"\nOpening {URL} in your browser...\n")
        webbrowser.open(URL)

    import threading
    threading.Thread(target=open_browser_later, daemon=True).start()

    # 5. Start the dev server (blocks until you press Ctrl+C).
    print("Starting VORA-Global demo... (press Ctrl+C to stop)")
    try:
        sh(f"{npm} run dev")
    except KeyboardInterrupt:
        print("\nDemo stopped. Bye!")
    finally:
        if voice_proc is not None:
            voice_proc.terminate()
            print("Voice model service stopped.")


if __name__ == "__main__":
    main()

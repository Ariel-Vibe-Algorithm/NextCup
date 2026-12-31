"""Opt-in LAN rehearsal. The normal NextCup launcher remains loopback-only."""
import base64
import html
import io
import ipaddress
import os
from pathlib import Path
import socket
import subprocess
import sys
import time
import webbrowser

import qrcode

from .backend import TAGS, qr_codes

PORT = 8518
ROOT = Path(__file__).resolve().parents[1]
NETWORKS = tuple(map(ipaddress.ip_network, ("192.168.0.0/16", "10.0.0.0/8", "172.16.0.0/12")))


def lan_addresses():
    hosts = socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET)
    addresses = {ipaddress.ip_address(host[4][0]) for host in hosts}
    return sorted(str(ip) for ip in addresses if any(ip in net for net in NETWORKS))


def setup_page(origin):
    """Build a self-contained local guide from the same tag map as the app."""
    png = io.BytesIO()
    qrcode.make(origin + "/", box_size=8).save(png, format="PNG")
    home = dict(url=origin + "/", image=base64.b64encode(png.getvalue()).decode())
    cards = [("פתיחת NextCup", home)]
    cards.extend(("הספל של " + TAGS[key], obj) for key, obj in qr_codes(origin).items())
    template = (ROOT / "demo_ui" / "phone_setup.html").read_text(encoding="utf-8")
    content = []
    for label, item in cards:
        url = html.escape(item["url"], quote=True)
        content.append(f'<article><h2>{html.escape(label)}</h2>'
                       f'<a href="{url}" target="_blank" rel="noopener">'
                       f'<img alt="QR {html.escape(label)}" src="data:image/png;base64,{item["image"]}"></a>'
                       f'<a href="{url}" target="_blank" rel="noopener" dir="ltr">{url}</a></article>')
    return template.replace("<!-- cards -->", "".join(content))


def launch(host):
    origin = f"http://{host}:{PORT}"
    page = ROOT / "run_local" / "phone-setup.html"
    page.parent.mkdir(exist_ok=True)
    page.write_text(setup_page(origin), encoding="utf-8")
    env = dict(os.environ, NEXTCUP_PUBLIC_URL=origin, NEXTCUP_GOOGLE_CLIENT_ID="")
    command = [sys.executable, "-m", "streamlit", "run", "app.py",
               "--server.address", host, "--server.port", str(PORT),
               "--browser.serverAddress", host, "--browser.serverPort", str(PORT),
               "--server.headless", "true", "--server.fileWatcherType", "none"]
    with socket.socket() as probe:
        probe.bind((host, PORT))
    with subprocess.Popen(command, env=env, cwd=ROOT) as server:
        try:
            for _ in range(60):
                if server.poll() is not None:
                    return 1
                try:
                    with socket.create_connection((host, PORT), timeout=0.4):
                        break
                except OSError:
                    time.sleep(0.25)
            else:
                print("The demo did not start. Check the selected address.")
                return 1
            print(f"Phone URL: {origin}/\nScan the QR codes in {page.name}. Press Ctrl+C to stop.")
            webbrowser.open(page.as_uri())
            return server.wait()
        finally:
            if server.poll() is None:
                server.terminate()


def main():
    try:
        ips = lan_addresses()
        if not ips:
            print("Connect this PC and your phone to the same trusted home Wi-Fi, then try again.")
            return 1
        print("NextCup | Temporary phone demo on trusted private Wi-Fi only.")
        print("Devices on this network can open the HTTP demo. Use sample data only.")
        for n, ip in enumerate(ips, 1):
            print(f"{n}. {ip}")
        choice = input("Enter the Wi-Fi address number to start, or press Enter to cancel: ").strip()
        if not choice:
            return 0
        if choice not in [str(i + 1) for i in range(len(ips))]:
            print("Invalid selection. No server started.")
            return 1
        return launch(ips[int(choice) - 1])
    except (KeyboardInterrupt, EOFError):
        return 0
    except OSError as exc:
        print(f"Cannot start phone demo. Check your Wi-Fi and port {PORT}. {exc}")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

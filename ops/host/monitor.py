#!/usr/bin/python3 -I
"""Read-only Ubuntu checks. Only fixed labels are sent to Healthchecks."""
import argparse
import hashlib
import http.client
import os
from pathlib import Path
import re
import shutil
import stat
import subprocess
import sys
import time

CONFIG = Path("/etc/restact-monitor")
KEYS = Path("/home/administrator/.ssh/authorized_keys")
PERIODIC = Path("/var/lib/apt/periodic")
REBOOT = Path("/run/reboot-required")
DAY = 86400


def command(*args):
    return subprocess.check_output(
        args, text=True, timeout=12,
        env={"PATH": "/usr/sbin:/usr/bin:/sbin:/bin", "LC_ALL": "C"},
    ).strip()


def active(unit):
    return command("systemctl", "show", "-p", "ActiveState", "--value", unit) == "active"


def ssh_policy():
    config = command("/usr/sbin/sshd", "-T").lower().splitlines()
    required = {"permitrootlogin no", "passwordauthentication no",
                "kbdinteractiveauthentication no", "pubkeyauthentication yes",
                "x11forwarding no", "allowagentforwarding no"}
    users = [line for line in config if line.startswith("allowusers ")]
    return (required.issubset(config) and users == ["allowusers administrator"]
            and (active("ssh.socket") or active("ssh.service")))


def authorized_keys():
    info = KEYS.lstat()
    if not stat.S_ISREG(info.st_mode) or info.st_size > 65536 or info.st_mode & 0o022:
        return False
    digest = hashlib.sha256(KEYS.read_bytes()).hexdigest()
    return digest == (CONFIG / "keys.sha256").read_text().strip()


def firewall():
    status = command("/usr/sbin/ufw", "status", "verbose")
    return ("Status: active" in status
            and "Default: deny (incoming)" in status
            and "ENABLED=yes" in Path("/etc/ufw/ufw.conf").read_text().splitlines())


def updates():
    config = command("apt-config", "dump").splitlines()
    for key in ("Update-Package-Lists", "Unattended-Upgrade"):
        if f'APT::Periodic::{key} "1";' not in config:
            return False
    for unit in ("apt-daily", "apt-daily-upgrade"):
        if not active(unit + ".timer"):
            return False
        if command("systemctl", "show", "-p", "Result", "--value", unit + ".service") != "success":
            return False
    return 'APT::Periodic::Enable "0";' not in config


def updates_recent():
    # Give a fresh installation one scheduling window. Reinstalling never resets it.
    cutoff = time.time() - 3 * DAY
    if (CONFIG / "installed").stat().st_mtime > cutoff:
        return True
    return all((PERIODIC / name).stat().st_mtime > cutoff
               for name in ("update-success-stamp", "upgrade-stamp"))


def reboot_due():
    return REBOOT.exists() and time.time() - REBOOT.stat().st_mtime >= 7 * DAY


def disk():
    usage = shutil.disk_usage("/")
    return usage.free > usage.total * 0.20


def memory():
    data = Path("/proc/pressure/memory").read_text()
    avg = re.search(r"^full .*?avg300=([0-9.]+)", data, re.M)
    return avg is not None and float(avg[1]) < 10


def recent_log(*args):
    return command("journalctl", "-b", "--since=-15min", "-q", "-o", "cat",
                   "--no-pager", *args)


def no_oom():
    return not re.search(r"oom-kill:|out of memory: killed process|oom_reaper:",
                         recent_log("-k"), re.I)


def stable(unit):
    return active(unit) and recent_log("-u", unit).count("Scheduled restart job") < 3


def tunnel():
    if not stable("cloudflared.service"):
        return False
    conn = http.client.HTTPConnection("127.0.0.1", 20241, timeout=5)
    try:
        conn.request("GET", "/ready")
        return conn.getresponse().status == 200
    finally:
        conn.close()


def problems():
    checks = {
        "ssh-policy": ssh_policy, "authorized-keys": authorized_keys,
        "firewall": firewall, "updates": updates, "updates-overdue": updates_recent,
        "reboot-overdue": lambda: not reboot_due(), "disk": disk,
        "memory-pressure": memory, "oom": no_oom,
    }
    if (CONFIG / "check-demo").exists():
        checks["demo"] = lambda: stable("restact-acorn.service")
    if (CONFIG / "check-tunnel").exists():
        checks["tunnel"] = tunnel

    failures = []
    for name, check in checks.items():
        try:
            if not check():
                failures.append(name)
        except (OSError, ValueError, subprocess.SubprocessError) as error:
            print(f"{name}: {error}", file=sys.stderr)
            failures.append(name + "-error")
    return failures


def ping_path(url):
    if not re.fullmatch(r"https://hc-ping\.com/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}", url):
        raise ValueError("expected a Healthchecks UUID ping URL")
    return url.removeprefix("https://hc-ping.com")


def report(failures):
    path = ping_path((CONFIG / "ping-url").read_text().strip())
    conn = http.client.HTTPSConnection("hc-ping.com", timeout=10)
    try:
        conn.request("POST", path + ("/fail" if failures else ""),
                     body=", ".join(failures).encode("ascii"),
                     headers={"Content-Type": "text/plain"})
        response = conn.getresponse()
        if response.status != 200 or response.read(64).strip() != b"OK":
            raise OSError("ping rejected")
    finally:
        conn.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--send", action="store_true", help="send the scheduled heartbeat")
    group.add_argument("--test-alert", action="store_true", help="send a test failure")
    group.add_argument("--set-url", action="store_true", help="store a new ping URL")
    args = parser.parse_args()
    if args.set_url:
        import getpass
        url = getpass.getpass("Healthchecks UUID ping URL (hidden): ").strip()
        try:
            ping_path(url)
        except ValueError as error:
            parser.error(str(error))
        tmp = CONFIG / "ping-url.new"
        with tmp.open("w") as file:
            os.fchmod(file.fileno(), 0o600)
            file.write(url + "\n")
        tmp.replace(CONFIG / "ping-url")
        return 0
    failures = ["test-alert"] if args.test_alert else problems()
    print("Checks:", ", ".join(failures) or "healthy", flush=True)
    if args.send or args.test_alert:
        try:
            report(failures)
        except (OSError, ValueError, http.client.HTTPException):
            print("Heartbeat delivery failed. Check the URL, DNS and HTTPS.", file=sys.stderr)
            return 2
    return int(bool(failures) and not args.test_alert)


if __name__ == "__main__":
    sys.exit(main())

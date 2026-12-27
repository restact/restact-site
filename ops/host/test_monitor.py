"""Run with python3 -B -m unittest from this directory. No network or root needed."""
import contextlib
import io
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch

import monitor as m

URL = "https://hc-ping.com/01234567-89ab-cdef-0123-456789abcdef"
SSH = """permitrootlogin no
passwordauthentication no
kbdinteractiveauthentication no
pubkeyauthentication yes
x11forwarding no
allowagentforwarding no
allowusers administrator"""


class MonitorTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.enterContext(patch.multiple(m, CONFIG=self.root, PERIODIC=self.root,
                                         KEYS=self.root / "keys", REBOOT=self.root / "reboot"))
        (self.root / "installed").touch()
        (self.root / "ping-url").write_text(URL)

    def test_ssh(self):
        with patch.object(m, "active", return_value=True), patch.object(m, "command") as cli:
            cli.return_value = SSH
            self.assertTrue(m.ssh_policy())
            for bad in [SSH.replace("passwordauthentication no", "passwordauthentication yes"),
                        SSH + "\nallowusers guest", SSH.replace("permitrootlogin no", "")]:
                cli.return_value = bad
                self.assertFalse(m.ssh_policy())

    def test_keys(self):
        m.KEYS.write_bytes(b"original")
        m.KEYS.chmod(0o600)
        (self.root / "keys.sha256").write_text(m.hashlib.sha256(b"original").hexdigest())
        self.assertTrue(m.authorized_keys())
        m.KEYS.write_bytes(b"changed")
        self.assertFalse(m.authorized_keys())

    def test_timing(self):
        now = m.time.time()
        m.REBOOT.touch()
        self.assertFalse(m.reboot_due())
        self.assertTrue(m.updates_recent())
        with patch.object(m.time, "time", return_value=now + 8 * m.DAY):
            self.assertTrue(m.reboot_due())
            for stamp in ["update-success-stamp", "upgrade-stamp"]:
                (self.root / stamp).touch()
            self.assertFalse(m.updates_recent())
            for stamp in ["update-success-stamp", "upgrade-stamp"]:
                m.os.utime(self.root / stamp, (m.time.time(), m.time.time()))
            self.assertTrue(m.updates_recent())

    def test_pressure_and_oom(self):
        with patch.object(Path, "read_text", return_value="full avg10=1 avg60=4 avg300=10.01 total=1"):
            self.assertFalse(m.memory())
        with patch.object(m, "recent_log", return_value="Out of memory: Killed process 42"):
            self.assertFalse(m.no_oom())

    def test_demo(self):
        with patch.object(m, "active", return_value=True), patch.object(
                m, "recent_log", return_value="Scheduled restart job\n" * 3):
            self.assertFalse(m.stable("example"))
        with patch.object(m, "stable", return_value=True), patch.object(
                m.http.client, "HTTPConnection") as conn:
            response = conn.return_value.getresponse.return_value
            response.status = 503
            self.assertFalse(m.tunnel())
            response.status = 200
            self.assertTrue(m.tunnel())

    def test_errors_do_not_hide_failures(self):
        checks = ["ssh_policy", "authorized_keys", "firewall", "updates", "disk", "memory", "no_oom"]
        for name in checks:
            self.enterContext(patch.object(m, name, return_value=True))
        m.firewall.side_effect = subprocess.TimeoutExpired("ufw", 10)
        m.disk.return_value = False
        with contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(m.problems(), ["firewall-error", "disk"])

    def test_firewall(self):
        with patch.object(m, "command") as cli, patch.object(Path, "read_text") as config:
            cli.return_value = "Status: active\nDefault: deny (incoming), allow (outgoing)"
            config.return_value = "ENABLED=yes\n"
            self.assertTrue(m.firewall())
            cli.return_value = "Status: inactive"
            self.assertFalse(m.firewall())
            cli.return_value = "Status: active\nDefault: allow (incoming)"
            self.assertFalse(m.firewall())

    def test_update_policy(self):
        daily = ('APT::Periodic::Update-Package-Lists "1";\n'
                 'APT::Periodic::Unattended-Upgrade "1";')
        with patch.object(m, "command") as cli, patch.object(m, "active", return_value=True) as active:
            cli.side_effect = [daily, "success", "success"]
            self.assertTrue(m.updates())
            cli.side_effect = [daily, "success", "exit-code"]
            self.assertFalse(m.updates())
            cli.side_effect = [daily.replace('"1"', '"0"')]
            self.assertFalse(m.updates())
            active.return_value = False
            cli.side_effect = [daily]
            self.assertFalse(m.updates())

    @patch("getpass.getpass", return_value=URL)
    def test_private_url_file(self, prompt):
        with patch.object(m.sys, "argv", ["monitor", "--set-url"]):
            self.assertEqual(m.main(), 0)
        secret = self.root / "ping-url"
        self.assertEqual(secret.stat().st_mode & 0o777, 0o600)
        self.assertEqual(secret.read_text().strip(), URL)

    def test_invalid_destinations(self):
        for bad in (URL + "/fail", URL.replace("https:", "http:"),
                    URL.replace("hc-ping.com", "example.org"), URL + "?secret"):
            with self.assertRaises(ValueError):
                m.ping_path(bad)

    @patch.object(m.http.client, "HTTPSConnection")
    def test_delivery(self, https):
        conn = https.return_value
        response = conn.getresponse.return_value
        response.status = 200
        response.read.return_value = b"OK"
        for labels, suffix in (([], ""), (["disk", "ssh-policy"], "/fail")):
            m.report(labels)
            self.assertEqual(conn.request.call_args.args, ("POST", m.ping_path(URL) + suffix))
            self.assertEqual(conn.request.call_args.kwargs["body"], ", ".join(labels).encode())
        for status, body in [(200, b"OK (not found)"), (200, b"OK (rate limited)"),
                             (301, b"OK"), (500, b"")]:
            response.status, response.read.return_value = status, body
            with self.assertRaises(OSError):
                m.report([])

    @patch.object(m, "report", side_effect=OSError(URL))
    @patch.object(m, "problems", return_value=[])
    def test_no_secret_disclosure(self, checks, report):
        log = io.StringIO()
        with patch.object(m.sys, "argv", ["monitor", "--send"]), \
                contextlib.redirect_stdout(log), contextlib.redirect_stderr(log):
            self.assertEqual(m.main(), 2)
            self.assertNotIn(URL, log.getvalue())

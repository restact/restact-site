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


class LiveMonitorTest(unittest.TestCase):
    host = "demo.example.org"

    def setUp(self):
        self.access = {"required": True, "teamName": "test", "audTag": ["a" * 64]}
        self.rule = {"hostname": self.host, "service": "http://127.0.0.1:8788",
                     "originRequest": {"access": self.access}}
        self.config = {"ingress": [self.rule, {"service": "http_status:404"}]}
        self.diag = {"tunnelID": "test-tunnel"}
        self.enterContext(patch.object(m, "connector_json", side_effect={
            "/config": {"config": self.config}, "/diag/tunnel": self.diag
        }.__getitem__))
        self.baseline, team = m.route(self.host)
        self.assertEqual(team, "test")
        self.assertNotIn(self.access["audTag"][0], self.baseline)
        self.assertTrue(self.baseline.startswith(self.host + " private "))

    def test_service_budget(self):
        with patch.object(m, "command") as cli:
            for current in [30, 99, 100, 101]:
                cli.return_value = f"MemoryHigh=100\nMemoryCurrent={current}"
                self.assertEqual(m.demo_memory(), current < 100)
        with patch.object(m, "recent_log") as journal:
            journal.return_value = "Acorn host exited. Temporary sessions retired.\n" * 2
            self.assertTrue(m.runtime_stable())
            journal.return_value += "Acorn project cleanup failed. Retrying.\n"
            self.assertFalse(m.runtime_stable())

    @patch.object(m.socket, "socket")
    def test_read_only_runtime_status(self, sock):
        client = sock.return_value.__enter__.return_value
        stream = client.makefile.return_value.__enter__.return_value
        for state in ["idle", "starting", "running", "backoff", "unknown"]:
            stream.read.return_value = m.json.dumps({"mode": "restactd", "host": state})
            self.assertEqual(m.runtime_ready(), state in ("idle", "starting", "running"))
        stream.read.return_value = b'{"host":"idle","mode":"guided"}'
        self.assertFalse(m.runtime_ready())
        client.connect.assert_called_with("/run/restact-acorn/operator.sock")
        self.assertTrue(all(call.args == (b"status",) for call in client.sendall.call_args_list))

    @patch.object(m.os, "geteuid", return_value=0)
    @patch.object(m.subprocess, "run")
    def test_unprivileged_probe(self, run, uid):
        run.return_value.returncode = 0
        self.assertTrue(m.probe(self.host))
        self.assertEqual(run.call_args.kwargs["user"], "restact-acorn")
        self.assertEqual(run.call_args.kwargs["extra_groups"], ())
        self.assertEqual(run.call_args.args[0][-3:], ["https://" + self.host, "live", "8788"])
        self.access.clear()
        baseline, team = m.route(self.host)
        self.assertIn(" public ", baseline)
        run.return_value.returncode = 1
        self.assertFalse(m.edge(self.host, team))
        self.assertEqual(run.call_args.args[0][-2:], ["https://" + self.host, "live"])

    @patch.object(m, "edge", return_value=True)
    def test_pinned_access_and_tunnel(self, edge):
        verify = m.live_checks(self.baseline)["demo-route"]
        self.diag["connectorID"] = "after-restart"
        self.assertTrue(verify())
        for obj, change in [(self.access, {"required": False}), (self.access, {"audTag": ["b" * 64]}),
                            (self.access, {"teamName": "other"}), (self.diag, {"tunnelID": "other"})]:
            with patch.dict(obj, change):
                self.assertFalse(verify())
        edge.assert_called_once_with(self.host, "test")

    def test_route_drift(self):
        for obj, change in [(self.rule, {"path": "/issues"}), (self.rule, {"hostname": "other.example.org"}),
                            (self.rule, {"service": "http://localhost:1234"}),
                            (self.rule["originRequest"], {"httpHostHeader": "other"}),
                            (self.config["ingress"][1], {"service": "http://localhost:8788"}),
                            (self.access, {"audTag": ["a" * 64, "b" * 64]})]:
            with patch.dict(obj, change), self.assertRaises(ValueError):
                m.route(self.host)
        self.config["ingress"].append(self.rule)
        with self.assertRaises(ValueError):
            m.route(self.host)

    @patch.object(m.http.client, "HTTPSConnection")
    def test_signed_out_edge(self, connect):
        response = connect.return_value.getresponse.return_value
        response.status = 302
        response.getheader.return_value = "https://test.cloudflareaccess.com/cdn-cgi/access/login/" + self.host + "?state=test"
        self.assertTrue(m.edge(self.host, "test"))
        self.assertEqual([c.args for c in connect.return_value.request.call_args_list],
                         [("GET", p) for p in ("/", "/issues/?implement=122", "/act/issues:priority", "/_issuetracker")])
        self.assertFalse(m.edge(self.host, "wrong-team"))
        response.status = 200
        self.assertFalse(m.edge(self.host, "test"))

    def test_enablement_and_failed_checks(self):
        for name in ("ssh_policy", "authorized_keys", "firewall", "updates", "updates_recent", "disk",
                     "memory", "no_oom", "stable", "runtime_stable", "demo_memory", "tunnel", "probe", "runtime_ready"):
            self.enterContext(patch.object(m, name, return_value=True))
        self.enterContext(patch.object(m, "reboot_due", return_value=False))
        config = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.enterContext(patch.object(m, "CONFIG", config))
        (config / "check-demo").touch()
        self.assertEqual(m.problems(), [])
        m.probe.assert_not_called()
        (config / "check-live").write_text("invalid")
        self.assertEqual(m.problems(), ["demo-config"])
        (config / "check-live").write_text(self.baseline + "\n")
        m.probe.side_effect = subprocess.TimeoutExpired("node", 12)
        m.runtime_ready.return_value = False
        m.connector_json.side_effect = m.http.client.BadStatusLine("private-data")
        with contextlib.redirect_stderr(io.StringIO()) as errors:
            self.assertEqual(m.problems(), ["demo-http-error", "demo-runtime", "demo-route-error"])
            self.assertNotIn("private-data", errors.getvalue())

    def test_inspect_requires_both_probes_and_never_pings(self):
        output = io.StringIO()
        with patch.object(m.sys, "argv", ["monitor", "--inspect-live", self.host]), \
                patch.object(m, "report") as report, patch.object(m, "edge", return_value=True) as edge, \
                patch.object(m, "probe", return_value=True) as probe, \
                contextlib.redirect_stdout(output), contextlib.redirect_stderr(io.StringIO()):
            self.assertEqual(m.main(), 0)
            self.assertEqual(output.getvalue().strip(), self.baseline)
            for check in (edge, probe):
                check.return_value = False
                with self.assertRaises(SystemExit):
                    m.main()
                check.return_value = True
            report.assert_not_called()


class ConnectorTest(unittest.TestCase):
    @patch.object(m.http.client, "HTTPConnection")
    def test_diagnostic_response(self, connect):
        response = connect.return_value.getresponse.return_value
        response.status = 200
        response.read.return_value = b'{"tunnelID":"abc"}'
        self.assertEqual(m.connector_json("/diag/tunnel"), {"tunnelID": "abc"})
        connect.assert_called_once_with("127.0.0.1", 20241, timeout=3)
        response.status = 500
        with self.assertRaises(ValueError):
            m.connector_json("/config")

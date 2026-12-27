# Ubuntu demo host

Use this guide to prepare a dedicated VPS for the demo. It assumes Ubuntu
Server 26.04 LTS with systemd, OpenSSH on TCP 22 and an administrator with
sudo. If your image uses a different account name or home directory, update
the SSH limits, installer and monitor together. Work
from a reviewed copy of this directory. The monitor uses system Python 3,
the system CA store and Ubuntu tools. It opens no inbound ports.

## Access and updates on a fresh host

Keep an existing SSH session open. Verify the host key independently, change
the provider password, and test two independent keys, including a recovery
key stored off the server. Confirm that sudo works in the second session.
Check for earlier drop-ins or Match blocks. The first effective value wins
for most [OpenSSH settings](https://ubuntu.com/server/docs/how-to/security/openssh-server/).

On a fresh server with no conflicting files, run

```sh
sudo install -m 0644 00-restact-*.conf /etc/ssh/sshd_config.d/
sudo sshd -t && sudo sshd -T | grep -Ei '^(allowusers|pubkeyauthentication|passwordauthentication|permitrootlogin|kbdinteractiveauthentication|x11forwarding|allowagentforwarding|maxauthtries|maxstartups|logingracetime) '
```

Compare the result to both files, then run `sudo systemctl reload ssh.service`.
Test a **new** connection with `ssh -o ControlPath=none -o IdentitiesOnly=yes -i ~/.ssh/id_ed25519 administrator@HOST`.
If the client offers too many keys, select the correct identity explicitly.
If validation or access fails, use the existing session to move the new files
out of the include directory, validate again and reload. Do not close the
working connection until a new one succeeds.

For an inactive UFW with no existing rules, check `sudo ufw show added`
and ensure IPv6 is enabled in `/etc/default/ufw`. Allow SSH first. Arrange
an automatic rollback before enabling the firewall.

```sh
sudo ufw allow 22/tcp &&
sudo ufw default deny incoming &&
sudo ufw default allow outgoing &&
sudo systemd-run --unit=ufw-rollback --on-active=10min /usr/sbin/ufw disable &&
sudo ufw enable
```

Reconnect in a fresh terminal. Within ten minutes, run
`sudo systemctl stop ufw-rollback.timer && sudo ufw status verbose`.
Confirm only SSH is allowed inbound over IPv4 and IPv6. Run
`sudo apt update --error-on=any && sudo apt upgrade` and review the package
changes. Wait for completion before enabling daily updates.

```sh
sudo install -m 0644 99-restact-security /etc/apt/apt.conf.d/
sudo systemctl unmask apt-daily.timer apt-daily-upgrade.timer
sudo systemctl enable --now unattended-upgrades.service apt-daily.timer apt-daily-upgrade.timer
apt-config dump | grep -E '^APT::Periodic|^Unattended-Upgrade::(Allowed-Origins|Automatic-Reboot)'
systemctl list-timers 'apt-daily*'
sudo dpkg --audit
sudo sshd -t
```

Verify Ubuntu's [security origins](https://ubuntu.com/server/docs/how-to/software/automatic-updates/).
Reboot during a maintenance window when `/run/reboot-required` exists.
After reconnecting check `uname -r`, `sudo ufw status verbose`,
`systemctl --failed` and `sudo ss -lntup`.

## Install and test alerts

1. Create one [Healthchecks.io check](https://healthchecks.io/docs/) on a
   simple five-minute schedule with five minutes of grace. Enable a verified
   email integration. Keep the UUID ping URL private. Anyone with it can
   report false results.
2. Copy these files to a private directory on the server. Run
   `python3 -B -m unittest` there for offline tests. Review the files, then
   run `sudo bash ./install.sh` in a terminal. Compare every printed key
   fingerprint with your independent records before answering `y`.
   Paste the ping URL at the hidden prompt. Reinstalling preserves the key
   baseline, initial installation time, secret and optional checks.
3. Confirm a success in the dashboard. Send a deliberate failure with
   `sudo /usr/local/libexec/restact-monitor --test-alert`. Verify the email
   and the recovery at the next scheduled healthy check. For a full outage
   test, temporarily stop the timer, wait through the period and grace,
   then enable it again and run the service. Keep SSH access throughout.

The timer starts the monitor every five minutes and shortly after boot.
Root access is needed to inspect UFW, SSH and the protected key baseline.
The root-only directory `/etc/restact-monitor` stores the ping URL and
baseline. To rotate the URL, run
`sudo /usr/local/libexec/restact-monitor --set-url` followed by
`sudo systemctl start restact-monitor.service`.

A healthy check sends an empty HTTPS POST. A problem sends fixed labels to
the [failure endpoint](https://healthchecks.io/docs/http_api/). The service
exits nonzero on an unhealthy result or failed delivery. A missed heartbeat
alerts after about ten minutes from the last ping. Healthchecks sees the
source IP, timing and labels. Logs, host credentials and key material stay
local. A compromised root account can forge pings. Use a separate external
HTTP check after deployment to monitor the actual visitor path.

## Investigate an alert

```sh
sudo /usr/local/libexec/restact-monitor
sudo journalctl -u restact-monitor.service -n 30 --no-pager
systemctl list-timers restact-monitor.timer
```

The first command runs locally without sending a ping. A label ending
in `-error` means the check itself failed. A simultaneous outage can mask
other failures while the single check is already down.

| Label | What to inspect |
|---|---|
| Missing heartbeat | Host, timer, DNS, HTTPS connectivity, secret and delivery errors |
| ssh-policy | Effective global SSH login and forwarding policy plus socket or service status. Also review any Match blocks manually. |
| authorized-keys | Changes to the administrator key file or unsafe write permissions. Review every line before accepting an intentional change. |
| firewall | Active UFW, startup flag and default incoming deny. Review individual exceptions with `sudo ufw status verbose`. |
| updates | APT timer state, daily configuration and last service results |
| updates-overdue | Update or upgrade success stamps older than 72 hours, with an initial 72-hour grace. Check APT logs and `/var/log/unattended-upgrades/`. |
| reboot-overdue | Pending reboot for at least seven days. Schedule it and verify access afterwards. |
| disk | Root filesystem at or above 80% used. Check logs and storage growth. |
| memory-pressure, oom | Full memory stalls at least 10% over five minutes or a kernel OOM event in this boot in the last 15 minutes |
| demo, tunnel | Inactive unit or at least three scheduled restarts in 15 minutes. The tunnel also requires local readiness. |

For an intentional key rotation test the new login, review the file and
compare all fingerprints first. Then refresh the baseline explicitly.

```sh
ssh-keygen -lf ~/.ssh/authorized_keys
sha256sum ~/.ssh/authorized_keys | cut -d' ' -f1 | sudo tee /etc/restact-monitor/keys.sha256 >/dev/null
sudo systemctl start restact-monitor.service
```

## Enable application checks at deployment

After the [Acorn service](../acorn/README.md) is running, use
`sudo touch /etc/restact-monitor/check-demo`. For the tunnel, bind
the metrics listener to `127.0.0.1:20241` in the cloudflared configuration,
confirm [readiness](https://developers.cloudflare.com/tunnel/reference/useful-commands/)
with `curl -fsS http://127.0.0.1:20241/ready`, then run
`sudo touch /etc/restact-monitor/check-tunnel`. Run the local check again.
Remove the corresponding marker when retiring a service.

To stop monitoring, disable the timer with
`sudo systemctl disable --now restact-monitor.timer` and pause the
external check. Retire its URL when decommissioning the VPS.

/**
 *
 *	@Project: @cldmv/wol-proxy
 *	@Filename: /install-service.js
 *	@Date: 2026-11-28T11:00:00-08:00 (1795978800)
 *	@Author: Nate Corcoran <CLDMV>
 *	@Email: <Shinrai@users.noreply.github.com>
 *	-----
 *	@Last modified by: Nate Corcoran <CLDMV> (Shinrai@users.noreply.github.com)
 *	@Last modified time: 2026-11-28T11:00:00-08:00 (1795978800)
 *	-----
 *	@Copyright: Copyright (c) 2013-2026 Catalyzed Motivation Inc. All rights reserved.
 *
 */

/**
 * @fileoverview `wol-proxy install-service`: explicit, opt-in install of the bundled
 * systemd unit. Never runs on npm install. Prints the exact commands first, then runs
 * them (or only prints them with `--print`). Refuses anywhere systemd isn't running.
 */
const path = require('path');
const childProcess = require('child_process');
const fs = require('fs');

const SERVICE_SRC = path.join(__dirname, 'wol-proxy.service');
const SERVICE_DEST = '/etc/systemd/system/wol-proxy.service';

/**
 * The commands that install the unit. `sudo` is dropped when already root.
 * @param {{ uid: number }} opts
 * @returns {{ cmd: string, args: string[] }[]}
 */
function buildCommands({ uid }) {
	const steps = [
		['cp', SERVICE_SRC, SERVICE_DEST],
		['systemctl', 'daemon-reload']
	];
	return steps.map(([cmd, ...args]) => (uid === 0 ? { cmd, args } : { cmd: 'sudo', args: [cmd, ...args] }));
}

const format = ({ cmd, args }) => [cmd, ...args].join(' ');

/**
 * @param {object} [opts] Everything is injectable so tests never touch the host.
 * @returns {number} process exit code
 */
function main({
	argv = process.argv.slice(3),
	platform = process.platform,
	getuid = () => (typeof process.getuid === 'function' ? process.getuid() : -1),
	exists = fs.existsSync,
	exec = (cmd, args) => childProcess.execFileSync(cmd, args, { stdio: 'inherit' }),
	log = console.log,
	error = console.error
} = {}) {
	const unknown = argv.filter((a) => a !== '--print');
	if (unknown.length) {
		error(`wol-proxy install-service: unknown option ${unknown[0]}\nUsage: wol-proxy install-service [--print]`);
		return 2;
	}

	if (platform !== 'linux' || !exists('/run/systemd/system')) {
		error(
			'wol-proxy install-service needs Linux with systemd running; nothing was changed.\n' +
				'macOS and Windows have no automatic setup: run `wol-proxy` under launchd or a Windows service manager yourself.'
		);
		return 1;
	}

	const commands = buildCommands({ uid: getuid() });
	log('Commands:');
	for (const c of commands) log(`  ${format(c)}`);
	log('Then enable and start it:\n  sudo systemctl enable --now wol-proxy');

	if (argv.includes('--print')) return 0;

	for (const c of commands) {
		try {
			exec(c.cmd, c.args);
		} catch (err) {
			error(`Failed: ${format(c)}\n${err.message}`);
			return 1;
		}
	}
	log('Service file installed. Enable it with: sudo systemctl enable --now wol-proxy');
	return 0;
}

module.exports = { main, buildCommands, SERVICE_SRC, SERVICE_DEST };

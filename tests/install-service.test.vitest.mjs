/**
 *
 *	@Project: @cldmv/wol-proxy
 *	@Filename: /tests/install-service.test.vitest.mjs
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
 * @fileoverview `wol-proxy install-service` builds the systemd commands and runs
 * them through an injected `exec`, so nothing here ever runs `sudo`.
 */
import { describe, it, expect, vi } from "vitest";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const cjsRequire = createRequire(import.meta.url);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { main, buildCommands, SERVICE_DEST } = cjsRequire("../install-service.js");
const src = path.join(root, "wol-proxy.service");

/** Run main() with fakes; `systemd` toggles whether the host looks like systemd. */
function run({ argv = [], platform = "linux", systemd = true, uid = 1000, execImpl } = {}) {
	const exec = vi.fn(execImpl);
	const out = [];
	const err = [];
	const code = main({
		argv,
		platform,
		getuid: () => uid,
		exists: (p) => systemd && p === "/run/systemd/system",
		exec,
		log: (m) => out.push(m),
		error: (m) => err.push(m)
	});
	return { code, exec, out: out.join("\n"), err: err.join("\n") };
}

describe("buildCommands", () => {
	it("copies to the service file inside /etc/systemd/system, never to a systemctl path", () => {
		expect(SERVICE_DEST).toBe("/etc/systemd/system/wol-proxy.service");
		const cmds = buildCommands({ uid: 1000 });
		expect(cmds[0]).toEqual({ cmd: "sudo", args: ["cp", src, SERVICE_DEST] });
		expect(cmds.map((c) => c.args.join(" "))).toContain("systemctl daemon-reload");
		for (const c of cmds) expect(c.args.join(" ")).not.toContain("/bin/systemctl/");
	});

	it("drops sudo when already root", () => {
		const cmds = buildCommands({ uid: 0 });
		expect(cmds.every((c) => c.cmd !== "sudo")).toBe(true);
		expect(cmds[0]).toEqual({ cmd: "cp", args: [src, SERVICE_DEST] });
	});
});

describe("install-service", () => {
	it("runs the printed commands in order", () => {
		const { code, exec, out } = run();
		expect(code).toBe(0);
		expect(exec.mock.calls.map((c) => [c[0], ...c[1]])).toEqual([
			["sudo", "cp", src, SERVICE_DEST],
			["sudo", "systemctl", "daemon-reload"]
		]);
		expect(out).toContain(`sudo cp ${src} ${SERVICE_DEST}`);
		expect(out).toContain("sudo systemctl enable --now wol-proxy");
	});

	it("--print shows the commands and runs nothing", () => {
		const { code, exec, out } = run({ argv: ["--print"] });
		expect(code).toBe(0);
		expect(exec).not.toHaveBeenCalled();
		expect(out).toContain(`sudo cp ${src} ${SERVICE_DEST}`);
	});

	it.each(["darwin", "win32"])("refuses on %s without running anything", (platform) => {
		const { code, exec, err } = run({ platform });
		expect(code).toBe(1);
		expect(exec).not.toHaveBeenCalled();
		expect(err).toMatch(/systemd/i);
	});

	it("refuses on Linux without systemd", () => {
		const { code, exec, err } = run({ systemd: false });
		expect(code).toBe(1);
		expect(exec).not.toHaveBeenCalled();
		expect(err).toMatch(/systemd/i);
	});

	it("reports a failing command and exits non-zero without continuing", () => {
		const { code, exec, err } = run({
			execImpl: () => {
				throw new Error("sudo: a password is required");
			}
		});
		expect(code).toBe(1);
		expect(exec).toHaveBeenCalledTimes(1);
		expect(err).toContain("sudo: a password is required");
	});

	it("rejects unknown options", () => {
		const { code, exec, err } = run({ argv: ["--bogus"] });
		expect(code).toBe(2);
		expect(exec).not.toHaveBeenCalled();
		expect(err).toContain("--bogus");
	});
});

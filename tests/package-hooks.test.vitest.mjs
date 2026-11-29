/**
 *
 *	@Project: @cldmv/wol-proxy
 *	@Filename: /tests/package-hooks.test.vitest.mjs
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
 * @fileoverview The package must not run anything on install. A `postinstall` that
 * called `sudo` used to fire on every `npm install` / `npm ci`.
 */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

describe("package install hooks", () => {
	it.each(["preinstall", "install", "postinstall", "prepublish", "prepare"])("has no %s script", (hook) => {
		expect(pkg.scripts?.[hook]).toBeUndefined();
	});

	it("does not ship postinstall.js", () => {
		expect(fs.existsSync(path.join(root, "postinstall.js"))).toBe(false);
		expect(pkg.files).not.toContain("postinstall.js");
	});

	it("still ships the service file and the install-service module", () => {
		expect(pkg.files).toContain("wol-proxy.service");
		expect(pkg.files).toContain("install-service.js");
	});
});

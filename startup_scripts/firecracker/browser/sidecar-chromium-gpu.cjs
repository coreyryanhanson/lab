// Lab-only GPU experiment: identical to the recipe's sidecar.cjs but forces
// Chromium onto ANGLE's Vulkan backend so the NVIDIA ICD (verified working in
// the container via vulkaninfo) is actually asked for hardware. Mount this
// over /opt/sidecar/sidecar.cjs from compose.override.yaml.
const { chromium } = require("playwright");

const dataDir = process.env.DATA_DIR || "/data/profile";
const attachPort = process.env.ATTACH_INTERNAL_PORT || "9300";
const screenW = process.env.SCREEN_W || "1600";
const screenH = process.env.SCREEN_H || "1000";

(async () => {
	try {
		const context = await chromium.launchPersistentContext(dataDir, {
			headless: false,
			chromiumSandbox: process.env.CHROMIUM_SANDBOX === "1",
			args: [
				`--remote-debugging-port=${attachPort}`,
				`--window-size=${screenW},${screenH}`,
				"--use-angle=vulkan",
				"--enable-features=Vulkan",
			],
		});
		context.on("close", () => {
			console.error("[sidecar] browser exited — shutting down");
			process.exit(1);
		});
		await context.pages()[0]?.goto("file:///opt/sidecar/boot.html").catch(() => {});
	} catch (err) {
		console.error(`[sidecar] launch failed: ${err?.stack || err}`);
		process.exit(1);
	}
})();

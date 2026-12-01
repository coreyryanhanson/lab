// Lab-only GPU experiment: identical to the recipe's sidecar-firefox.cjs but
// with prefs that force the accelerated-GL attempt (modern replacements for
// MOZ_X11_EGL, which the GLX default ignores). Under the NVIDIA-only GLVND
// env set in compose.override.yaml, the forced X11-EGL attempt fails against
// Xvfb and Firefox falls back to GLX — the deliberate outcome, since GLX is
// the path the vglrun wrapper (start-vgl.sh) intercepts. Mount this over
// /opt/sidecar/sidecar-firefox.cjs from compose.override.yaml.
const { firefox } = require("playwright");

const wsPort = Number(process.env.ATTACH_INTERNAL_PORT || "9300");
const wsPath = process.env.WS_PATH || "/firefox";

(async () => {
	try {
		const server = await firefox.launchServer({
			headless: false,
			host: "0.0.0.0",
			port: wsPort,
			wsPath,
			_sharedBrowser: true,
			firefoxUserPrefs: {
				// EGL on X11 instead of GLX — GLX always routes through the
				// X server and lands on Mesa/llvmpipe inside the container.
				"gfx.x11-egl.force-enabled": true,
				"layers.acceleration.force-enabled": true,
				"webgl.force-enabled": true,
			},
		});
		server.on("close", (code, signal) => {
			console.error(`[sidecar] browser exited (${code ?? signal}) — shutting down`);
			process.exit(1);
		});
		const boot = await firefox.connect(`ws://127.0.0.1:${wsPort}${wsPath}`)
			.catch(() => null);
		if (boot) {
			await boot.newPage().then((warm) => warm.close()).catch(() => {});
			await boot.newPage()
				.then((page) => page.goto("file:///opt/sidecar/boot.html"))
				.catch(() => {});
		}
	} catch (err) {
		console.error(`[sidecar] launch failed: ${err?.stack || err}`);
		process.exit(1);
	}
})();

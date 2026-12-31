// JEO Editor desktop window.
// Starts the editor's local web server, opens it in a window, and gives the
// editor a way to save projects as real folders on disk.

const { app, BrowserWindow, ipcMain, shell } = require("electron");
const { spawn, execFile } = require("node:child_process");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const path = require("node:path");

const PORT = Number(process.env.JEO_PORT || 3210);
const APP_URL = `http://localhost:${PORT}`;
const WEB_DIR = path.resolve(__dirname, "../web");
// Where your own things live: projects, exports, music/sounds/emoji, and the
// live-link file.
//  - JEO_DATA_DIR, if set, wins.
//  - The original author's layout keeps these folders NEXT TO the code folder
//    (recognised by a "projects" folder and a CLAUDE.md there).
//  - Everyone else gets a "data" folder inside the code folder. It is ignored
//    by git, so updates never touch your projects.
const REPO_ROOT = path.resolve(__dirname, "../..");
const LEGACY_ROOT = path.resolve(__dirname, "../../..");
const DATA_ROOT =
	process.env.JEO_DATA_DIR ||
	(fs.existsSync(path.join(LEGACY_ROOT, "projects")) &&
	fs.existsSync(path.join(LEGACY_ROOT, "CLAUDE.md"))
		? LEGACY_ROOT
		: path.join(REPO_ROOT, "data"));
const PROJECTS_DIR = process.env.JEO_PROJECTS_DIR || path.join(DATA_ROOT, "projects");
const OUTPUT_DIR = process.env.JEO_OUTPUT_DIR || path.join(DATA_ROOT, "output");
const ASSETS_DIR = process.env.JEO_ASSETS_DIR || path.join(DATA_ROOT, "assets");
const ICON_PATH = path.join(__dirname, "icon.ico");

// Test helpers: --capture=<png path> [--eval-file=<js path>] [--capture-delay=<ms>]
const argValue = (name) => {
	const hit = process.argv.find((arg) => arg.startsWith(`--${name}=`));
	return hit ? hit.slice(name.length + 3) : null;
};
const CAPTURE_PATH = argValue("capture");
const EVAL_FILE = argValue("eval-file");
const CAPTURE_DELAY = Number(argValue("capture-delay") || 8000);
const FORCE_DEV = process.argv.includes("--dev");

// tests only: every window's console messages go to this file
if (process.env.JEO_CONSOLE_LOG) {
	app.on("web-contents-created", (_event, contents) => {
		contents.on("console-message", (_e, level, message, line, source) => {
			try {
				fs.appendFileSync(
					process.env.JEO_CONSOLE_LOG,
					`[${contents.id}:${level}] ${message} (${String(source).slice(-60)}:${line})
`,
				);
			} catch {}
		});
	});
}

// A video editor should never have its preview sound blocked.
app.commandLine.appendSwitch("autoplay-policy", "no-user-gesture-required");
// tests only: a pretend microphone, so voice recording can be checked
if (process.env.JEO_FAKE_MIC) {
  app.commandLine.appendSwitch("use-fake-device-for-media-stream");
  app.commandLine.appendSwitch("use-fake-ui-for-media-stream");
}

let serverProcess = null;
let mainWindow = null;

function ping() {
	return new Promise((resolve) => {
		const request = http.get(APP_URL, (response) => {
			response.resume();
			resolve(true);
		});
		request.on("error", () => resolve(false));
		request.setTimeout(5000, () => {
			request.destroy();
			resolve(false);
		});
	});
}

async function waitForServer({ timeoutMs, isAlive }) {
	const startedAt = Date.now();
	while (Date.now() - startedAt < timeoutMs) {
		if (await ping()) return true;
		// the server program stopped by itself: no point waiting longer
		if (isAlive && !isAlive()) return false;
		await new Promise((resolve) => setTimeout(resolve, 500));
	}
	return false;
}

function findNextBin() {
	const candidates = [
		path.join(WEB_DIR, "node_modules/next/dist/bin/next"),
		path.resolve(WEB_DIR, "../../node_modules/next/dist/bin/next"),
	];
	return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

async function startServer() {
	if (await ping()) return; // already running (for example a dev server)

	const nextBin = findNextBin();
	if (!nextBin) throw new Error("Could not find Next.js. Run `bun install`.");

	const hasBuild = fs.existsSync(path.join(WEB_DIR, ".next", "BUILD_ID"));
	const mode = hasBuild && !FORCE_DEV ? "start" : "dev";
	const args = [nextBin, mode, "-p", String(PORT)];
	if (mode === "dev") args.push("--turbopack");

	serverProcess = spawn(process.execPath, args, {
		cwd: WEB_DIR,
		env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", PORT: String(PORT) },
		stdio: ["ignore", "pipe", "pipe"],
		windowsHide: true,
	});
	const logPath = path.join(app.getPath("userData"), "server.log");
	const log = fs.createWriteStream(logPath, { flags: "w" });
	serverProcess.stdout.pipe(log);
	serverProcess.stderr.pipe(log);
	serverProcess.on("exit", () => {
		serverProcess = null;
	});

	// A busy laptop can need well over a minute here. Keep waiting (up to 5
	// minutes) for as long as the server program is still running.
	const ready = await waitForServer({
		timeoutMs: 300000,
		isAlive: () => serverProcess !== null,
	});
	if (!ready) {
		const why = serverProcess
			? "The editor server took more than 5 minutes to start. The computer may be very busy: close other programs and try again."
			: "The editor server stopped while starting.";
		throw new Error(`${why} Details: ${logPath}`);
	}
}

function stopServer() {
	if (!serverProcess) return;
	const pid = serverProcess.pid;
	serverProcess = null;
	if (process.platform === "win32") {
		execFile("taskkill", ["/pid", String(pid), "/T", "/F"], () => {});
	} else {
		process.kill(pid);
	}
}

// ---------- project folders on disk ----------

const shortId = (id) => String(id).replace(/[^a-zA-Z0-9]/g, "").slice(0, 8);
const safeName = (name) =>
	String(name || "Untitled")
		.replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 60) || "Untitled";
const isSafeId = (id) => typeof id === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(id);

async function findProjectDir({ id }) {
	if (!isSafeId(id)) throw new Error("Bad project id");
	await fsp.mkdir(PROJECTS_DIR, { recursive: true });
	const suffix = `[${shortId(id)}]`;
	const entries = await fsp.readdir(PROJECTS_DIR, { withFileTypes: true });
	const hit = entries.find(
		(entry) => entry.isDirectory() && entry.name.endsWith(suffix),
	);
	return hit ? path.join(PROJECTS_DIR, hit.name) : null;
}

async function ensureProjectDir({ id, name }) {
	const existing = await findProjectDir({ id });
	const wantedName = name ? `${safeName(name)} [${shortId(id)}]` : null;
	if (existing) {
		if (wantedName && path.basename(existing) !== wantedName) {
			const renamed = path.join(PROJECTS_DIR, wantedName);
			try {
				await fsp.rename(existing, renamed);
				return renamed;
			} catch {
				return existing; // folder busy; keep the old name
			}
		}
		return existing;
	}
	const created = path.join(
		PROJECTS_DIR,
		wantedName || `Untitled [${shortId(id)}]`,
	);
	await fsp.mkdir(path.join(created, "media"), { recursive: true });
	return created;
}

async function writeFileAtomic(filePath, data) {
	const tempPath = `${filePath}.tmp`;
	await fsp.writeFile(tempPath, data);
	await fsp.rename(tempPath, filePath);
}

function mediaFileName({ mediaId, fileName }) {
	const extension = path.extname(String(fileName || "")).slice(0, 10);
	return `${mediaId}${/^\.[a-zA-Z0-9]+$/.test(extension) ? extension : ""}`;
}

function registerIpc() {
	ipcMain.handle("jeo:writeProject", async (_event, { id, name, json }) => {
		const dir = await ensureProjectDir({ id, name });
		await writeFileAtomic(path.join(dir, "project.json"), json);
	});

	ipcMain.handle("jeo:listProjects", async () => {
		await fsp.mkdir(PROJECTS_DIR, { recursive: true });
		const entries = await fsp.readdir(PROJECTS_DIR, { withFileTypes: true });
		const projects = [];
		for (const entry of entries) {
			if (!entry.isDirectory() || entry.name.startsWith("_")) continue;
			try {
				const json = await fsp.readFile(
					path.join(PROJECTS_DIR, entry.name, "project.json"),
					"utf8",
				);
				projects.push({ json });
			} catch {
				// not a project folder
			}
		}
		return projects;
	});

	// Ids of projects whose folder sits in projects\_trash. The trash wins: a
	// project moved there (in the app, or by hand in Explorer) leaves the list.
	ipcMain.handle("jeo:listTrashedProjectIds", async () => {
		const trashDir = path.join(PROJECTS_DIR, "_trash");
		const entries = await fsp.readdir(trashDir, { withFileTypes: true }).catch(() => []);
		const ids = [];
		for (const entry of entries) {
			if (!entry.isDirectory()) continue;
			try {
				const parsed = JSON.parse(
					await fsp.readFile(path.join(trashDir, entry.name, "project.json"), "utf8"),
				);
				if (typeof parsed?.metadata?.id === "string") ids.push(parsed.metadata.id);
			} catch {
				// not a project folder
			}
		}
		return ids;
	});

	// Deleting a project in the app moves its folder to projects\_trash.
	ipcMain.handle("jeo:trashProject", async (_event, { id }) => {
		const dir = await findProjectDir({ id });
		if (!dir) return;
		const trashDir = path.join(PROJECTS_DIR, "_trash");
		await fsp.mkdir(trashDir, { recursive: true });
		await fsp.rename(
			dir,
			path.join(trashDir, `${path.basename(dir)} ${Date.now()}`),
		);
	});

	ipcMain.handle(
		"jeo:writeMedia",
		async (_event, { projectId, mediaId, fileName, metaJson, data }) => {
			if (!isSafeId(mediaId)) throw new Error("Bad media id");
			const dir = await ensureProjectDir({ id: projectId });
			const mediaDir = path.join(dir, "media");
			await fsp.mkdir(mediaDir, { recursive: true });
			await writeFileAtomic(
				path.join(mediaDir, mediaFileName({ mediaId, fileName })),
				Buffer.from(data),
			);
			await writeFileAtomic(path.join(mediaDir, `${mediaId}.json`), metaJson);
		},
	);

	ipcMain.handle("jeo:listMedia", async (_event, { projectId }) => {
		const dir = await findProjectDir({ id: projectId });
		if (!dir) return [];
		const mediaDir = path.join(dir, "media");
		let names = [];
		try {
			names = await fsp.readdir(mediaDir);
		} catch {
			return [];
		}
		const items = [];
		for (const name of names) {
			if (!name.endsWith(".json")) continue;
			try {
				const mediaId = name.slice(0, -5);
				// the real file's size, so the editor can spot a wrong stored copy
				const fileName = names.find(
					(other) => !other.endsWith(".json") && !other.endsWith(".tmp") && path.parse(other).name === mediaId,
				);
				const stat = fileName ? await fsp.stat(path.join(mediaDir, fileName)).catch(() => null) : null;
				items.push({
					mediaId,
					metaJson: await fsp.readFile(path.join(mediaDir, name), "utf8"),
					size: stat ? stat.size : null,
				});
			} catch {
				// skip unreadable entries
			}
		}
		return items;
	});

	ipcMain.handle("jeo:readMedia", async (_event, { projectId, mediaId }) => {
		if (!isSafeId(mediaId)) throw new Error("Bad media id");
		const dir = await findProjectDir({ id: projectId });
		if (!dir) return null;
		const mediaDir = path.join(dir, "media");
		const names = await fsp.readdir(mediaDir).catch(() => []);
		const fileName = names.find(
			(name) =>
				!name.endsWith(".json") &&
				!name.endsWith(".tmp") &&
				path.parse(name).name === mediaId,
		);
		if (!fileName) return null;
		const buffer = await fsp.readFile(path.join(mediaDir, fileName));
		return {
			data: buffer.buffer.slice(
				buffer.byteOffset,
				buffer.byteOffset + buffer.byteLength,
			),
		};
	});

	ipcMain.handle("jeo:deleteMedia", async (_event, { projectId, mediaId }) => {
		if (!isSafeId(mediaId)) throw new Error("Bad media id");
		const dir = await findProjectDir({ id: projectId });
		if (!dir) return;
		const mediaDir = path.join(dir, "media");
		const names = await fsp.readdir(mediaDir).catch(() => []);
		for (const name of names) {
			if (path.parse(name).name === mediaId) {
				await fsp.rm(path.join(mediaDir, name), { force: true });
			}
		}
	});

	// ---- my assets folder: music, sound-effects, emoji ----
	const ASSET_KINDS = ["music", "sound-effects", "emoji"];
	const ASSET_EXTENSIONS = new Set([
		".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac",
		".png", ".jpg", ".jpeg", ".webp",
	]);

	ipcMain.handle("jeo:listAssets", async () => {
		const assets = [];
		for (const kind of ASSET_KINDS) {
			const dir = path.join(ASSETS_DIR, kind);
			await fsp.mkdir(dir, { recursive: true }).catch(() => {});
			const names = await fsp.readdir(dir).catch(() => []);
			for (const name of names.sort()) {
				if (!ASSET_EXTENSIONS.has(path.extname(name).toLowerCase())) continue;
				const stat = await fsp.stat(path.join(dir, name)).catch(() => null);
				if (!stat || !stat.isFile()) continue;
				assets.push({ kind, name, relPath: `${kind}/${name}`, size: stat.size });
			}
		}
		return assets;
	});

	ipcMain.handle("jeo:readAsset", async (_event, { relPath }) => {
		const full = path.resolve(ASSETS_DIR, String(relPath));
		const inside = full.startsWith(path.resolve(ASSETS_DIR) + path.sep);
		if (!inside || !ASSET_EXTENSIONS.has(path.extname(full).toLowerCase())) {
			throw new Error("Not an asset file");
		}
		const buffer = await fsp.readFile(full);
		return {
			data: buffer.buffer.slice(
				buffer.byteOffset,
				buffer.byteOffset + buffer.byteLength,
			),
		};
	});

	ipcMain.handle("jeo:showAssetsFolder", async (_event, { kind }) => {
		const dir = ASSET_KINDS.includes(kind)
			? path.join(ASSETS_DIR, kind)
			: ASSETS_DIR;
		await fsp.mkdir(dir, { recursive: true }).catch(() => {});
		await shell.openPath(dir);
	});

	// ---- auto-follow: track a point with OpenCV (Python) ----
	ipcMain.handle(
		"jeo:trackPoint",
		async (_event, { projectId, mediaId, start, end, x, y, box }) => {
			if (!isSafeId(mediaId)) throw new Error("Bad media id");
			const dir = await findProjectDir({ id: projectId });
			const mediaDir = dir ? path.join(dir, "media") : null;
			const names = mediaDir ? await fsp.readdir(mediaDir).catch(() => []) : [];
			const fileName = names.find(
				(name) =>
					!name.endsWith(".json") &&
					!name.endsWith(".tmp") &&
					path.parse(name).name === mediaId,
			);
			if (!fileName) {
				return { ok: false, error: "The clip's file is not in the project folder.", points: [] };
			}
			const numbers = [start, end, x, y, box].map((value) => String(Number(value)));
			return await new Promise((resolve) => {
				execFile(
					"py",
					[path.join(__dirname, "tools", "track_point.py"), path.join(mediaDir, fileName), ...numbers],
					{ windowsHide: true, timeout: 120000, maxBuffer: 16 * 1024 * 1024 },
					(error, stdout) => {
						try {
							resolve(JSON.parse(String(stdout).trim().split(/\r?\n/).pop()));
						} catch {
							resolve({
								ok: false,
								error: error ? `Tracking could not run: ${error.message}` : "Tracking gave no result.",
								points: [],
							});
						}
					},
				);
			});
		},
	);

	// ---- "Open in CapCut": is a JEO draft with this name already there? ----
	ipcMain.handle("jeo:capcutDraftCheck", async (_event, { name }) => {
		const folderName = capcutFolderName(name);
		const folder = path.join(capcutDraftsDir(), folderName);
		const stat = await fsp.stat(folder).catch(() => null);
		let next = folderName;
		for (let number = 2; fs.existsSync(path.join(capcutDraftsDir(), next)); number++) {
			next = `${folderName} (${number})`;
		}
		return {
			// "exists" means: one that JEO made, so it may be replaced
			exists: Boolean(stat && stat.isDirectory() && isJeoDraft(folder)),
			folderName,
			nextName: next,
			modified: stat ? stat.mtimeMs : null,
			capcutRunning: await isCapCutRunning(),
		};
	});

	// ---- "Open in CapCut": write the timeline as a CapCut draft ----
	// mode "replace": the JEO draft with the same name is moved to
	// output\_capcut-replaced (kept, not deleted) and the new one takes its place
	ipcMain.handle("jeo:exportToCapCut", async (_event, { projectId, data, mode }) => {
		const dir = await findProjectDir({ id: projectId });
		if (!dir) return { ok: false, error: "The project folder was not found." };
		const mediaDir = path.join(dir, "media");
		const names = await fsp.readdir(mediaDir).catch(() => []);
		const pathFor = (mediaId) => {
			const fileName = names.find(
				(name) =>
					!name.endsWith(".json") &&
					!name.endsWith(".tmp") &&
					path.parse(name).name === mediaId,
			);
			return fileName ? path.join(mediaDir, fileName) : "";
		};
		// the cover arrives as base64; hand the converter a file instead
		let coverFile = "";
		if (typeof data.coverBase64 === "string" && data.coverBase64.length > 100) {
			coverFile = path.join(app.getPath("temp"), `jeo-capcut-cover-${Date.now()}.jpg`);
			await fsp.writeFile(coverFile, Buffer.from(data.coverBase64, "base64")).catch(() => {
				coverFile = "";
			});
		}
		const payload = {
			...data,
			coverBase64: undefined,
			cover: coverFile,
			clips: (data.clips || []).map((clip) => ({ ...clip, path: pathFor(clip.mediaId) })),
			audio: (data.audio || []).map((item) => ({ ...item, path: pathFor(item.mediaId) })),
		};

		const capcutWasRunning = await isCapCutRunning();

		let replaced = null;
		if (mode === "replace") {
			const folderName = capcutFolderName(data.name);
			const oldFolder = path.join(capcutDraftsDir(), folderName);
			if (fs.existsSync(oldFolder) && isJeoDraft(oldFolder)) {
				const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
				const backupDir = path.join(OUTPUT_DIR, "_capcut-replaced");
				const backup = path.join(backupDir, `${folderName} ${stamp}`);
				try {
					await fsp.mkdir(backupDir, { recursive: true });
					await moveFolder(oldFolder, backup);
					replaced = backup;
				} catch {
					return {
						ok: false,
						error: `"${folderName}" is in use. Close it in CapCut (go back to CapCut's home screen), then try again. Nothing was changed.`,
						leftOut: [],
					};
				}
			}
		}

		const result = await new Promise((resolve) => {
			const child = execFile(
				"py",
				[path.join(__dirname, "tools", "capcut_export.py")],
				{ windowsHide: true, timeout: 60000, maxBuffer: 8 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: "utf-8", JEO_CAPCUT_DRAFTS: capcutDraftsDir() } },
				(error, stdout) => {
					try {
						resolve(JSON.parse(String(stdout).trim().split(/\r?\n/).pop()));
					} catch {
						resolve({ ok: false, error: error ? `The CapCut export could not run: ${error.message}` : "The CapCut export gave no result." });
					}
				},
			);
			child.stdin.end(JSON.stringify(payload));
		});

		if (coverFile) fsp.rm(coverFile, { force: true }).catch(() => {});
		// the new draft could not be written: put the old one back
		if (replaced && !result.ok) {
			await moveFolder(replaced, path.join(capcutDraftsDir(), capcutFolderName(data.name))).catch(() => {});
			replaced = null;
		}
		if (replaced) result.replacedBackup = replaced;
		if (result.ok && !capcutWasRunning && !process.env.JEO_NO_CAPCUT_LAUNCH) {
			const exe = path.join(process.env.LOCALAPPDATA || "", "CapCut", "Apps", "CapCut.exe");
			if (fs.existsSync(exe)) {
				spawn(exe, [], { detached: true, stdio: "ignore" }).unref();
			}
		}
		return { ...result, capcutWasRunning };
	});

	// ---- live link: read a media file a control call asked to bring in ----
	ipcMain.handle("jeo:readLiveMedia", async (_event, { filePath }) => {
		const full = path.resolve(String(filePath));
		if (!liveMediaAllowed.has(full)) throw new Error("That file was not asked for through the live link");
		const buffer = await fsp.readFile(full);
		return { data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) };
	});

	// ---- is CapCut's window up? (so the editor can say "CapCut is open") ----
	ipcMain.handle("jeo:capcutWindowOpen", async () =>
		new Promise((resolve) => {
			execFile(
				"tasklist",
				["/V", "/FO", "CSV", "/NH", "/FI", "IMAGENAME eq CapCut.exe"],
				{ windowsHide: true, timeout: 8000 },
				(_error, stdout) => {
					// the last column is the window title; background helpers show "N/A"
					const rows = String(stdout || "").split(/\r?\n/).filter((row) => /CapCut\.exe/i.test(row));
					resolve(rows.some((row) => !/"N\/A"\s*$/.test(row.trim())));
				},
			);
		}),
	);

	// ---- bring a CapCut project in (CapCut's own files are only read) ----
	const runCapCutReader = (args) =>
		new Promise((resolve) => {
			execFile(
				"py",
				[path.join(__dirname, "tools", "capcut_import.py"), ...args],
				{ windowsHide: true, timeout: 60000, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, PYTHONIOENCODING: "utf-8" } },
				(error, stdout) => {
					try {
						resolve(JSON.parse(String(stdout)));
					} catch {
						resolve({ ok: false, error: error ? `CapCut's projects could not be read: ${error.message}` : "CapCut's projects could not be read." });
					}
				},
			);
		});
	// only files named by the last plan may be read through this door
	const capcutFiles = new Set();

	ipcMain.handle("jeo:capcutList", async () => {
		const result = await runCapCutReader(["--list"]);
		if (!result.ok) return result;
		// small covers, so the list can show a picture for each project
		const drafts = await Promise.all(
			result.drafts.map(async (draft) => {
				let cover = "";
				if (draft.cover) {
					const data = await fsp.readFile(draft.cover).catch(() => null);
					if (data && data.length < 600 * 1024) cover = `data:image/jpeg;base64,${data.toString("base64")}`;
				}
				return { ...draft, cover };
			}),
		);
		return { ok: true, drafts };
	});

	ipcMain.handle("jeo:capcutPlan", async (_event, { name }) => {
		const result = await runCapCutReader(["--draft", String(name)]);
		capcutFiles.clear();
		if (result.ok) for (const file of result.plan.files) capcutFiles.add(path.normalize(file.path));
		return result;
	});

	ipcMain.handle("jeo:capcutReadFile", async (_event, { filePath }) => {
		const full = path.normalize(String(filePath));
		if (!capcutFiles.has(full)) throw new Error("Not a file of the CapCut project being imported");
		const buffer = await fsp.readFile(full);
		return {
			data: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength),
		};
	});

	// ---- AI chat history, kept in the project folder ----
	ipcMain.handle("jeo:readChat", async (_event, { projectId }) => {
		// wait for any chat lines a background job is still writing
		await jobs.chatSettled(projectId);
		const dir = await findProjectDir({ id: projectId });
		if (!dir) return null;
		return await fsp.readFile(path.join(dir, "chat.json"), "utf8").catch(() => null);
	});

	ipcMain.handle("jeo:writeChat", async (event, { projectId, json }) => {
		// only the main window writes chats; a hidden background editor never does
		if (!mainWindow || event.sender !== mainWindow.webContents) return;
		// one writer at a time per project (background jobs write here too)
		await jobs.queueChatWrite(projectId, async () => {
			const dir = await ensureProjectDir({ id: projectId });
			await writeFileAtomic(path.join(dir, "chat.json"), String(json));
		});
	});

	ipcMain.handle("jeo:updateNow", async (_event, args) => restartForUpdate(args || {}));
	ipcMain.handle("jeo:checkGitHub", async () => checkGitHub().catch(() => ({ ok: false, reason: "error" })));
	ipcMain.handle("jeo:pullUpdate", async () => pullUpdate());
	// ---- the merged title bar ----
	ipcMain.handle("jeo:setTitleBar", async (_event, { dark }) => {
		if (!mainWindow || mainWindow.isDestroyed()) return;
		try {
			mainWindow.setTitleBarOverlay({
				color: "#00000000",
				symbolColor: dark ? "#e8e8e8" : "#1a1a1a",
			});
		} catch {}
	});
	ipcMain.handle("jeo:showAppMenu", async () => {
		if (!mainWindow || mainWindow.isDestroyed()) return;
		const { Menu } = require("electron");
		const menu = Menu.getApplicationMenu();
		if (menu) menu.popup({ window: mainWindow, x: 8, y: 38 });
	});

	ipcMain.handle("jeo:appInfo", async () => ({
		dataFolder: DATA_ROOT,
		codeFolder: REPO_ROOT,
		commit: (await git(["log", "-1", "--format=%h %cs %s"])).out,
	}));
	// AI chat: one job per project, several at once (jobs.cjs)
	ipcMain.handle("jeo:chatSend", async (_event, args) => jobs.send(args || {}));
	ipcMain.handle("jeo:chatStop", async (_event, args) => jobs.stop(args && args.projectId));
	ipcMain.handle("jeo:jobs", async () => jobs.snapshot());
	ipcMain.handle("jeo:jobSeen", async (_event, { projectId }) => jobs.seen(projectId));
	ipcMain.handle("jeo:setMaxJobs", async (_event, { value }) => jobs.setMaxJobs(value));
	ipcMain.handle("jeo:activeProject", async (event, { projectId }) => {
		// only the main window says what the user is looking at
		if (mainWindow && event.sender === mainWindow.webContents) await jobs.setMainProject(projectId || null);
	});
	ipcMain.handle("jeo:releaseProject", async (_event, { projectId }) => jobs.releaseProject(projectId));
	ipcMain.handle("jeo:leftProject", async (_event, { projectId }) => jobs.leftProject(projectId));
	ipcMain.handle("jeo:claimProject", async (_event, { projectId }) => jobs.claimProject(projectId));

	ipcMain.handle("jeo:showProjectFolder", async (_event, { id }) => {
		const dir = (await findProjectDir({ id })) || PROJECTS_DIR;
		await shell.openPath(dir);
	});
}

// ---------- control channel (for the MCP server) ----------

const crypto = require("node:crypto");
const CONTROL_TOKEN = crypto.randomBytes(24).toString("hex");
let controlPort = 0;

// ---------- live link: Claude (in a chat outside the app) drives THIS window ----------
// The running editor writes where it can be reached into live\control.json.
// tools\jeo-live.cjs reads that and sends tool calls, so edits asked for in a
// Claude chat happen in the open window straight away, with no reload.
const LIVE_FILE =
	process.env.JEO_LIVE_FILE || path.join(DATA_ROOT, "live", "control.json");
const MEDIA_EXTENSIONS = new Set([
	".mp4", ".mov", ".m4v", ".webm", ".mkv", ".mp3", ".wav", ".m4a", ".aac", ".ogg", ".flac",
	".png", ".jpg", ".jpeg", ".webp", ".gif",
]);
// files a control call has asked to bring in; only these can be read
const liveMediaAllowed = new Set();

async function projectsOnDisk() {
	const entries = await fsp.readdir(PROJECTS_DIR, { withFileTypes: true }).catch(() => []);
	const projects = [];
	for (const entry of entries) {
		if (!entry.isDirectory() || entry.name.startsWith("_")) continue;
		try {
			const parsed = JSON.parse(
				await fsp.readFile(path.join(PROJECTS_DIR, entry.name, "project.json"), "utf8"),
			);
			if (parsed?.metadata?.id) {
				projects.push({ id: parsed.metadata.id, name: parsed.metadata.name || entry.name });
			}
		} catch {
			// not a project folder
		}
	}
	return projects;
}

const APP_TOOLS = [
	{
		name: "list_projects",
		description: "List the user's JEO Editor projects (id and name), and which one is open in the window.",
		inputSchema: { type: "object", properties: {} },
	},
	{
		name: "open_project",
		description: "Open a project in the JEO Editor window by id or by name. The open project is saved first.",
		inputSchema: { type: "object", properties: { id: { type: "string" }, name: { type: "string" } } },
	},
	{
		name: "new_project",
		description: "Create a new empty project and open it in the window.",
		inputSchema: { type: "object", properties: { name: { type: "string" } }, required: ["name"] },
	},
	{
		name: "import_media",
		description: "Bring a video, picture or sound file from this computer into the open project's media (by full path). It is copied in; the original is not changed.",
		inputSchema: { type: "object", properties: { path: { type: "string" } }, required: ["path"] },
	},
];

function waitForEditor({ id, timeoutMs = 45000 }) {
	// a project is ready when the editor says it is the active one AND the page
	// is at its address (a new project is active before its page has loaded)
	const script = `(async () => {
		const until = Date.now() + ${timeoutMs};
		while (Date.now() < until) {
			const active = window.__jeoEditor?.project?.getActiveOrNull?.();
			if (active && active.metadata.id === ${JSON.stringify(id)} && window.__jeoControl && location.pathname === ${JSON.stringify(`/editor/${id}`)}) return true;
			await new Promise((r) => setTimeout(r, 300));
		}
		return false;
	})()`;
	return mainWindow.webContents.executeJavaScript(script, true).catch(() => false);
}

/**
 * Loads a project's page in the main window. Call it only after saving: the
 * page's "unsaved changes" guard would otherwise cancel the load without a
 * word, leaving the old address under the new project (its tab then hangs).
 */
async function loadProjectPage(id) {
	const contents = mainWindow.webContents;
	const leaveAnyway = (event) => event.preventDefault(); // = ignore the guard
	contents.on("will-prevent-unload", leaveAnyway);
	try {
		// the page may redirect itself while loading; waitForEditor is the check
		await mainWindow.loadURL(`${APP_URL}/editor/${id}`).catch(() => {});
	} finally {
		contents.removeListener("will-prevent-unload", leaveAnyway);
	}
}

async function callAppTool(tool, args, project = null) {
	const run = (script) => mainWindow.webContents.executeJavaScript(script, true);
	const activeId = await run(`window.__jeoEditor?.project?.getActiveOrNull?.()?.metadata.id ?? null`).catch(() => null);
	if (tool === "list_projects") {
		const projects = await projectsOnDisk();
		return { ok: true, result: { open: project || activeId, projects } };
	}
	if (tool === "open_project") {
		const projects = await projectsOnDisk();
		const wanted = String(args.id || args.name || "").toLowerCase();
		const match =
			projects.find((p) => p.id === args.id) ||
			projects.find((p) => p.name.toLowerCase() === wanted) ||
			projects.find((p) => wanted && p.name.toLowerCase().includes(wanted));
		if (!match) return { ok: false, error: `No project matches. Projects: ${projects.map((p) => p.name).join(", ")}` };
		if (match.id === activeId) return { ok: true, result: { opened: match.name, id: match.id, alreadyOpen: true } };
		await run(`(async () => { try { await window.__jeoEditor?.project?.saveCurrentProject?.(); } catch {} })()`).catch(() => {});
		await loadProjectPage(match.id);
		const ready = await waitForEditor({ id: match.id });
		return ready
			? { ok: true, result: { opened: match.name, id: match.id } }
			: { ok: false, error: "The project did not finish opening in time." };
	}
	if (tool === "new_project") {
		const name = String(args.name || "New project").slice(0, 120);
		await run(`(async () => { try { await window.__jeoEditor?.project?.saveCurrentProject?.(); } catch {} })()`).catch(() => {});
		const id = await run(`(async () => window.__jeoEditor ? await window.__jeoEditor.project.createNewProject({ name: ${JSON.stringify(name)} }) : null)()`).catch(() => null);
		if (!id) return { ok: false, error: "The editor could not create a project. Is its window showing the editor or the projects page?" };
		await loadProjectPage(id);
		const ready = await waitForEditor({ id });
		return ready ? { ok: true, result: { created: name, id } } : { ok: false, error: "The new project did not finish opening in time." };
	}
	if (tool === "import_media") {
		const full = path.resolve(String(args.path || ""));
		if (!MEDIA_EXTENSIONS.has(path.extname(full).toLowerCase())) {
			return { ok: false, error: "That is not a video, picture or sound file I can bring in." };
		}
		const stat = await fsp.stat(full).catch(() => null);
		if (!stat || !stat.isFile()) return { ok: false, error: `File not found: ${full}` };
		if (stat.size > 1024 * 1024 * 1024) return { ok: false, error: "That file is over 1 GB; bring it in with the Import button instead." };
		liveMediaAllowed.add(full);
		return await callEditor({ tool: "import_media_file", args: { path: full, name: path.basename(full) }, project });
	}
	return null;
}

async function callEditor(payload) {
	if (!mainWindow || mainWindow.isDestroyed()) {
		return { ok: false, error: "The JEO Editor window is closed." };
	}
	if (!payload.list && APP_TOOLS.some((tool) => tool.name === payload.tool)) {
		// a Claude job inside one project's tab must not open other projects
		if (payload.project && (payload.tool === "open_project" || payload.tool === "new_project")) {
			return { ok: false, error: "You are working inside one project's tab. Tell the user to open the other project in its own tab." };
		}
		try {
			return await callAppTool(payload.tool, payload.args || {}, payload.project || null);
		} catch (error) {
			return { ok: false, error: String(error && error.message ? error.message : error) };
		}
	}
	if (payload.list) {
		try {
			const listed = await mainWindow.webContents.executeJavaScript(
				`(() => ({ tools: window.__jeoControl ? window.__jeoControl.listTools() : [] }))()`,
				true,
			);
			return { tools: [...APP_TOOLS, ...(listed.tools || []).filter((tool) => tool.name !== "import_media_file")] };
		} catch {
			return { tools: APP_TOOLS };
		}
	}
	const script = `(async () => window.__jeoControl
				? await window.__jeoControl.callTool(${JSON.stringify({
						name: String(payload.tool || ""),
						args: payload.args || {},
					})})
				: { ok: false, error: "Open a project in JEO Editor first." })()`;
	try {
		// a Claude job edits its own project: the main window if it shows it,
		// otherwise a hidden background editor (jobs.cjs)
		return await jobs.runIn(payload.project || null, (contents) => contents.executeJavaScript(script, true));
	} catch (error) {
		return { ok: false, error: String(error && error.message ? error.message : error) };
	}
}

function startControlServer() {
	return new Promise((resolve) => {
		const server = http.createServer((request, response) => {
			const reply = (status, body) => {
				response.writeHead(status, { "content-type": "application/json" });
				response.end(JSON.stringify(body));
			};
			if (
				request.method !== "POST" ||
				request.url !== "/call" ||
				request.headers["x-jeo-token"] !== CONTROL_TOKEN
			) {
				reply(403, { ok: false, error: "Not allowed." });
				return;
			}
			let body = "";
			request.setEncoding("utf8");
			request.on("data", (chunk) => {
				body += chunk;
				if (body.length > 2 * 1024 * 1024) request.destroy();
			});
			request.on("end", async () => {
				try {
					reply(200, await callEditor(JSON.parse(body)));
				} catch (error) {
					reply(200, { ok: false, error: String(error) });
				}
			});
		});
		// local machine only
		server.listen(0, "127.0.0.1", () => {
			controlPort = server.address().port;
			// tell tools\jeo-live.cjs where this window can be reached (the real
			// app always; a test window only when it is given its own file)
			if (!CAPTURE_PATH || process.env.JEO_LIVE_FILE) {
				fsp.mkdir(path.dirname(LIVE_FILE), { recursive: true })
					.then(() =>
						fsp.writeFile(
							LIVE_FILE,
							JSON.stringify({ port: controlPort, token: CONTROL_TOKEN, pid: process.pid, started: new Date().toISOString() }),
						),
					)
					.catch(() => {});
				app.on("will-quit", () => {
					try {
						const current = JSON.parse(fs.readFileSync(LIVE_FILE, "utf8"));
						if (current.pid === process.pid) fs.rmSync(LIVE_FILE, { force: true });
					} catch {
						// already gone
					}
				});
			}
			resolve();
		});
	});
}

// ---------- AI chat: Claude Code, headless ----------

const STYLE_FILE = path.join(DATA_ROOT, "style", "your-style.md");
const jobs = require("./jobs.cjs");

// ---------- CapCut drafts ----------

/** CapCut's drafts folder (tests set JEO_CAPCUT_DRAFTS to a scratch folder). */
function capcutDraftsDir() {
	return (
		process.env.JEO_CAPCUT_DRAFTS ||
		path.join(process.env.LOCALAPPDATA || "", "CapCut", "User Data", "Projects", "com.lveditor.draft")
	);
}

/**
 * The folder name the export uses: "(VIDEO SCRIPT) <project name>" (same rule
 * as capcut_export.py). CapCut names its exported video after the project, and
 * that is how the writer names finished videos.
 */
function capcutFolderName(name) {
	const safe = String(name || "").replace(/[<>:"/\\|?*]/g, "").trim() || "export";
	return `(VIDEO SCRIPT) ${safe}`;
}

/**
 * True for a CapCut project JEO Editor wrote: it holds the marker file the
 * export puts in, or has the old "JEO " name. Only such a project may ever be
 * replaced; the writer's own projects are never touched, whatever their name.
 */
function isJeoDraft(folder) {
	return (
		path.basename(folder).startsWith("JEO ") || fs.existsSync(path.join(folder, "jeo-export.json"))
	);
}

function isCapCutRunning() {
	return new Promise((resolve) => {
		execFile("tasklist", ["/FI", "IMAGENAME eq CapCut.exe", "/NH"], { windowsHide: true }, (_error, stdout) =>
			resolve(/CapCut\.exe/i.test(String(stdout))),
		);
	});
}

/** Moves a folder; across drives it copies, then removes the original. */
async function moveFolder(from, to) {
	try {
		await fsp.rename(from, to);
	} catch (error) {
		if (error.code !== "EXDEV") throw error;
		await fsp.cp(from, to, { recursive: true, errorOnExist: true });
		await fsp.rm(from, { recursive: true, force: true });
	}
}

function killTree(child) {
	if (!child) return;
	if (child.fake) {
		child.stopped = true;
		return;
	}
	if (process.platform === "win32") {
		execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], () => {});
	} else {
		child.kill();
	}
}

function findClaude() {
	const candidates = [
		process.env.JEO_CLAUDE_PATH,
		path.join(process.env.USERPROFILE || "", ".local", "bin", "claude.exe"),
		path.join(process.env.APPDATA || "", "npm", "claude.cmd"),
	].filter(Boolean);
	return candidates.find((candidate) => fs.existsSync(candidate)) || "claude";
}

async function prepareChatFiles({ projectId } = {}) {
	const dir = path.join(app.getPath("userData"), "ai");
	await fsp.mkdir(dir, { recursive: true });
	const instructions = await fsp.readFile(path.join(__dirname, "ai-instructions.md"), "utf8");
	const style = await fsp.readFile(STYLE_FILE, "utf8").catch(() => "");
	const promptFile = path.join(dir, "system-prompt.md");
	await fsp.writeFile(
		promptFile,
		`${instructions}\n\n---\n\n# The user's script guide and editing rules (style/your-style.md)\n\n${style}`,
	);
	// one MCP config per project, so each Claude's tool calls carry its project
	const configFile = path.join(dir, projectId ? `mcp-${String(projectId).replace(/[^a-zA-Z0-9-]/g, "")}.json` : "mcp.json");
	await fsp.writeFile(
		configFile,
		JSON.stringify({
			mcpServers: {
				"jeo-editor": {
					command: process.execPath,
					args: [path.join(__dirname, "mcp-server.cjs")],
					env: {
						ELECTRON_RUN_AS_NODE: "1",
						JEO_CONTROL_PORT: String(controlPort),
						JEO_CONTROL_TOKEN: CONTROL_TOKEN,
						JEO_PROJECT_ID: projectId ? String(projectId) : "",
					},
				},
			},
		}),
	);
	return { dir, promptFile, configFile };
}

const TOOL_LABELS = {
	get_state: "Reading the timeline",
	view_source: "Looking at the raw clip",
	view_timeline: "Checking the edit",
	build_cut: "Cutting the clip",
	set_clip: "Re-framing a shot",
	add_freeze: "Adding the freeze",
	add_text: "Adding a text",
	update_element: "Adjusting",
	delete_elements: "Removing",
	clear_overlays: "Clearing texts and effects",
	add_effect: "Adding an effect",
	add_arrow: "Adding an arrow",
	add_ending: "Building the ending",
	end_on_29: "Ending on :29",
	snap_texts_to_cuts: "Snapping texts to cuts",
	follow_head: "Making a tag follow",
	list_audio: "Looking at your sounds",
	add_audio: "Adding sound",
	undo: "Undoing",
	export_video: "Exporting",
};

function describeToolUse({ name, input }) {
	const short = String(name || "").replace(/^mcp__jeo-editor__/, "");
	const label = TOOL_LABELS[short] || short;
	const detail =
		typeof input?.text === "string"
			? `: ${input.text}`
			: typeof input?.kind === "string"
				? `: ${input.kind.replace(/_/g, " ")}`
				: "";
	return { name: short, summary: `${label}${detail}` };
}

/**
 * Tests only (JEO_FAKE_CLAUDE=<seconds per step>): a pretend Claude that adds
 * three texts to its project through the same tool route, without using the
 * user's Claude plan.
 */
async function fakeClaude({ projectId, text, onEvent, onChild, onDone }) {
	const child = { fake: true, stopped: false };
	onChild(child);
	const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
	const step = Number(process.env.JEO_FAKE_CLAUDE) * 1000 || 2000;
	onEvent({ type: "text", text: `Working on it (test): ${String(text).slice(0, 40)}` });
	for (let index = 0; index < 3 && !child.stopped; index++) {
		await wait(step);
		if (child.stopped) break;
		onEvent({ type: "tool", name: "add_text", summary: "Adding a text" });
		const result = await callEditor({
			tool: "add_text",
			args: { kind: "scene", text: `*FAKE ${index}*`, start: index + 0.2, end: index + 0.9 },
			project: projectId,
		});
		if (!result || result.ok === false) {
			onDone({ error: `test step failed: ${result && result.error}` });
			return;
		}
	}
	if (!child.stopped) onEvent({ type: "text", text: "Done (test)." });
	onDone({ sessionId: null });
}

/** Claude Code's own sign-in ran out: say how to fix it in plain words. */
const SIGNED_OUT = /failed to authenticate|oauth|not logged in|please log in|invalid api key|\/login/i;
const SIGNED_OUT_HELP =
	"Claude Code is signed out on this laptop, so Claude can't edit right now. To fix it: open PowerShell, type claude and press Enter, then type /login and follow the steps in the browser. Then send your message again.";

/** Starts one headless Claude for one project's message (jobs.cjs decides when). */
async function startClaude({ projectId, text, sessionId, onEvent, onChild, onDone }) {
	if (process.env.JEO_FAKE_CLAUDE) return fakeClaude({ projectId, text, onEvent, onChild, onDone });
	const { dir, promptFile, configFile } = await prepareChatFiles({ projectId });
	const args = [
		"-p",
		"--output-format", "stream-json",
		"--verbose",
		"--mcp-config", configFile,
		"--strict-mcp-config",
		"--append-system-prompt-file", promptFile,
		"--allowedTools", "mcp__jeo-editor",
		"--disallowedTools", "Bash,Edit,Write,Read,Glob,Grep,WebFetch,WebSearch,NotebookEdit,Task,Agent",
	];
	if (typeof sessionId === "string" && /^[0-9a-fA-F-]{8,64}$/.test(sessionId)) {
		args.push("--resume", sessionId);
	}
	let child;
	try {
		child = spawn(findClaude(), args, { cwd: dir, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
	} catch (error) {
		onDone({ error: `Could not start Claude Code: ${error.message}` });
		return;
	}
	onChild(child);
	let latestSession = typeof sessionId === "string" ? sessionId : null;
	let finished = false;
	let errorText = "";
	let stopped = false;
	const finish = (error) => {
		if (finished) return;
		finished = true;
		onDone({ sessionId: latestSession, ...(error ? { error } : {}) });
	};
	const lines = require("node:readline").createInterface({ input: child.stdout });
	lines.on("line", (line) => {
		let event;
		try {
			event = JSON.parse(line);
		} catch {
			return;
		}
		if (event.session_id) latestSession = event.session_id;
		if (event.type === "assistant" && Array.isArray(event.message?.content)) {
			for (const part of event.message.content) {
				// the sign-in error also arrives as a reply; it is shown once, below
				if (part.type === "text" && part.text && !SIGNED_OUT.test(part.text)) onEvent({ type: "text", text: part.text });
				else if (part.type === "tool_use") onEvent({ type: "tool", ...describeToolUse(part) });
			}
		} else if (event.type === "result" && event.is_error) {
			errorText = String(event.result || "Claude stopped with an error.");
		}
	});
	child.stderr.on("data", (chunk) => {
		errorText = (errorText + String(chunk)).slice(-600);
	});
	child.on("error", (error) =>
		finish(error.code === "ENOENT" ? "Claude Code was not found on this computer." : `Could not start Claude Code: ${error.message}`),
	);
	child.on("exit", (_code, signal) => {
		if (signal) stopped = true;
	});
	child.on("close", (code) => {
		if (stopped) return finish();
		if (SIGNED_OUT.test(errorText)) return finish(SIGNED_OUT_HELP);
		finish(code === 0 ? undefined : errorText.trim() || `Claude stopped (code ${code}).`);
	});
	child.stdin.write(String(text));
	child.stdin.end();
}

jobs.setup({
	app,
	port: PORT,
	getMainWindow: () => mainWindow,
	ensureProjectDir: (args) => ensureProjectDir(args),
	writeFileAtomic: (file, data) => writeFileAtomic(file, data),
	startClaude,
	killTree,
});

// ---------- updates ----------
// When Claude (or anyone) rebuilds the editor while it is open, the window
// keeps running the old version. This notices a finished new build and tells
// the page, which shows "Update ready" with the latest whats-new lines.

function versionPrint() {
	try {
		const buildId = fs.readFileSync(path.join(WEB_DIR, ".next", "BUILD_ID"), "utf8");
		const hash = crypto.createHash("sha1").update(buildId);
		for (const file of ["main.cjs", "preload.cjs", "mcp-server.cjs", "ai-instructions.md"]) {
			hash.update(fs.readFileSync(path.join(__dirname, file)));
		}
		for (const file of fs.readdirSync(path.join(__dirname, "tools")).sort()) {
			if (file.endsWith(".py")) hash.update(fs.readFileSync(path.join(__dirname, "tools", file)));
		}
		return hash.digest("hex");
	} catch {
		return null; // a build is being written right now
	}
}

function whatsNew() {
	try {
		const items = JSON.parse(
			fs.readFileSync(path.join(WEB_DIR, "public", "whats-new.json"), "utf8"),
		).items;
		return Array.isArray(items) ? items.map(String) : [];
	} catch {
		return [];
	}
}

function watchForUpdates() {
	const running = versionPrint();
	let seen = null;
	let announced = null;
	setInterval(() => {
		const now = versionPrint();
		if (!now || now === running || now === announced) {
			seen = null;
			return;
		}
		// announce only once it has stayed the same for two checks, so a build
		// that is still being written is never offered
		if (now !== seen) {
			seen = now;
			return;
		}
		announced = now;
		if (mainWindow && !mainWindow.isDestroyed()) {
			mainWindow.webContents.send("jeo:updateReady", whatsNew());
		}
	}, 3000);
}

// ---------- updates from GitHub ----------
// When the code folder is a git clone, the app looks at GitHub every few
// minutes. If there are new changes it says so, and "Get update" pulls them,
// installs anything new, rebuilds and restarts. Your projects are not touched.
function git(args, options = {}) {
	return new Promise((resolve) => {
		execFile(
			"git",
			args,
			{ cwd: REPO_ROOT, windowsHide: true, timeout: options.timeout || 60000, maxBuffer: 4 * 1024 * 1024, env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } },
			(error, stdout, stderr) => resolve({ ok: !error, out: String(stdout || "").trim(), err: String(stderr || "").trim() }),
		);
	});
}

async function checkGitHub() {
	if (!fs.existsSync(path.join(REPO_ROOT, ".git"))) return { ok: false, reason: "not-a-clone" };
	const branch = (await git(["rev-parse", "--abbrev-ref", "HEAD"])).out || "main";
	const remote = (await git(["config", "--get", `branch.${branch}.remote`])).out || "origin";
	const fetched = await git(["fetch", remote, "--quiet"], { timeout: 90000 });
	if (!fetched.ok) return { ok: false, reason: "offline" };
	const upstream = (await git(["rev-parse", "--abbrev-ref", `${branch}@{upstream}`])).out || `${remote}/main`;
	const behind = Number((await git(["rev-list", "--count", `HEAD..${upstream}`])).out || 0);
	if (!behind) return { ok: true, behind: 0, items: [] };
	const subjects = (await git(["log", `HEAD..${upstream}`, "--format=%s", "-n", "6"])).out
		.split(/\r?\n/)
		.filter(Boolean);
	return { ok: true, behind, items: subjects, upstream };
}

let remoteAnnounced = "";
function watchGitHub() {
	const look = async () => {
		const state = await checkGitHub().catch(() => ({ ok: false }));
		if (!state.ok || !state.behind) return;
		const key = `${state.behind}:${state.items[0] || ""}`;
		if (key === remoteAnnounced) return;
		remoteAnnounced = key;
		if (mainWindow && !mainWindow.isDestroyed()) {
			mainWindow.webContents.send("jeo:remoteUpdate", { count: state.behind, items: state.items });
		}
	};
	setTimeout(look, 25000);
	setInterval(look, 2 * 60 * 60 * 1000); // every 2 hours
}

function runStep(command, args, cwd, timeoutMs) {
	return new Promise((resolve) => {
		const child = spawn(command, args, { cwd, windowsHide: true, shell: process.platform === "win32" });
		let tail = "";
		const keep = (chunk) => {
			tail = (tail + String(chunk)).slice(-1500);
		};
		child.stdout.on("data", keep);
		child.stderr.on("data", keep);
		const timer = setTimeout(() => child.kill(), timeoutMs);
		child.on("error", (error) => {
			clearTimeout(timer);
			resolve({ ok: false, tail: String(error.message || error) });
		});
		child.on("close", (code) => {
			clearTimeout(timer);
			resolve({ ok: code === 0, tail });
		});
	});
}

let isPulling = false;
async function pullUpdate() {
	if (isPulling) return { ok: false, error: "An update is already running." };
	isPulling = true;
	const say = (stage) => {
		if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("jeo:pullProgress", stage);
	};
	try {
		const dirty = (await git(["status", "--porcelain", "--untracked-files=no"])).out;
		if (dirty) {
			return { ok: false, error: "This copy of the code has been changed by hand, so it cannot be updated automatically. Ask whoever set it up, or run update.cmd." };
		}
		say("Downloading the changes from GitHub");
		const pulled = await git(["pull", "--ff-only"], { timeout: 180000 });
		if (!pulled.ok) return { ok: false, error: `GitHub could not be reached or the update did not fit: ${pulled.err.split(/\r?\n/).pop() || "unknown reason"}` };
		say("Installing anything new (this can take a few minutes)");
		const installed = await runStep("bun", ["install", "--frozen-lockfile"], REPO_ROOT, 20 * 60 * 1000);
		if (!installed.ok) return { ok: false, error: "The new parts could not be installed. Run update.cmd to see why." };
		say("Building the new version (2 to 5 minutes)");
		const built = await runStep("bun", ["run", "build"], WEB_DIR, 25 * 60 * 1000);
		if (!built.ok) return { ok: false, error: "The new version did not build. Run update.cmd to see why." };
		say("Restarting");
		return { ok: true };
	} finally {
		isPulling = false;
	}
}

function restartForUpdate({ projectId }) {
	jobs.closeAll();
	if (serverProcess && process.platform === "win32") {
		// wait for the old server to be gone, so the new window starts a fresh one
		try {
			require("node:child_process").execFileSync(
				"taskkill",
				["/pid", String(serverProcess.pid), "/T", "/F"],
				{ windowsHide: true },
			);
		} catch {
			// already gone
		}
		serverProcess = null;
	}
	const args = [__dirname];
	if (typeof projectId === "string" && isSafeId(projectId)) {
		args.push(`--open-project=${projectId}`);
	}
	app.relaunch({ args });
	app.exit(0);
}

// ---------- window ----------

async function createWindow() {
	const TITLE_BAR_HEIGHT = 40;
	mainWindow = new BrowserWindow({
		width: Number((argValue("window-size") || "").split("x")[0]) || 1366,
		height: Number((argValue("window-size") || "").split("x")[1]) || 800,
		minWidth: 380,
		minHeight: 560,
		title: "JEO Editor",
		backgroundColor: "#0d0d0d",
		// JEO: no separate title strip or menu row. The editor's own top bar is
		// the title bar (like CapCut); Windows draws only the three window
		// buttons over its right end. The menu appears when Alt is pressed.
		titleBarStyle: "hidden",
		titleBarOverlay: { color: "#00000000", symbolColor: "#e8e8e8", height: TITLE_BAR_HEIGHT },
		show: !CAPTURE_PATH || process.argv.includes("--visible"),
		icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
		webPreferences: {
			preload: path.join(__dirname, "preload.cjs"),
			contextIsolation: true,
			nodeIntegration: false,
			backgroundThrottling: false,
		},
	});
	mainWindow.setMenuBarVisibility(false);
	if (!CAPTURE_PATH) mainWindow.maximize();

	// Links to other sites open in the normal browser, never inside the editor.
	mainWindow.webContents.setWindowOpenHandler(({ url }) => {
		if (!url.startsWith(APP_URL)) shell.openExternal(url);
		return { action: "deny" };
	});

	// Exports are saved straight into the output folder (never overwriting).
	mainWindow.webContents.session.on("will-download", (_event, item) => {
		fs.mkdirSync(OUTPUT_DIR, { recursive: true });
		const parsed = path.parse(item.getFilename() || "export.mp4");
		let target = path.join(OUTPUT_DIR, `${parsed.name}${parsed.ext}`);
		for (let version = 2; fs.existsSync(target); version++) {
			target = path.join(OUTPUT_DIR, `${parsed.name}_v${version}${parsed.ext}`);
		}
		item.setSavePath(target);
		item.once("done", (_doneEvent, state) => {
			if (!mainWindow || mainWindow.isDestroyed()) return;
			const message =
				state === "completed"
					? `Saved to output\\${path.basename(target)}`
					: "Export could not be saved";
			mainWindow.webContents
				.executeJavaScript(
					`window.dispatchEvent(new CustomEvent("jeo:export-saved", { detail: ${JSON.stringify(
						{ ok: state === "completed", message, path: target },
					)} }))`,
				)
				.catch(() => {});
		});
	});

	// --open-project=<id> opens that project instead of the most recent one
	const openProject = argValue("open-project");
	await mainWindow.loadURL(
		openProject && isSafeId(openProject)
			? `${APP_URL}/editor/${openProject}`
			: APP_URL,
	);

	if (CAPTURE_PATH) {
		await new Promise((resolve) => setTimeout(resolve, CAPTURE_DELAY));
		if (process.argv.includes("--test-remote-update")) {
			mainWindow.webContents.send("jeo:remoteUpdate", {
				count: 3,
				items: ["Example: a new effect", "Example: faster export", "Example: a fix"],
			});
		}
		if (process.argv.includes("--test-update-notice")) {
			mainWindow.webContents.send("jeo:updateReady", whatsNew());
		}
		let evalResult = null;
		if (EVAL_FILE) {
			try {
				evalResult = await mainWindow.webContents.executeJavaScript(
					fs.readFileSync(EVAL_FILE, "utf8"),
					true,
				);
			} catch (error) {
				evalResult = { error: String(error) };
			}
			await new Promise((resolve) => setTimeout(resolve, 2500));
		}
		// tests: let something the script started (a page change, an import) finish
		const afterEval = Number(argValue("after-eval-delay") || 0);
		if (afterEval > 0) await new Promise((resolve) => setTimeout(resolve, afterEval));
		const image = await mainWindow.webContents.capturePage();
		fs.writeFileSync(CAPTURE_PATH, image.toPNG());
		if (EVAL_FILE) {
			fs.writeFileSync(
				`${CAPTURE_PATH}.json`,
				JSON.stringify(evalResult ?? null, null, 2),
			);
		}
		app.quit();
	}
}

if (!app.requestSingleInstanceLock()) {
	app.quit();
} else {
	app.on("second-instance", () => {
		if (!mainWindow) return;
		if (mainWindow.isMinimized()) mainWindow.restore();
		mainWindow.focus();
	});

	app.whenReady().then(async () => {
		registerIpc();
		try {
			await startControlServer();
			await startServer();
			if (!CAPTURE_PATH) {
		watchForUpdates();
		watchGitHub();
	}
			await createWindow();
		} catch (error) {
			const { dialog } = require("electron");
			dialog.showErrorBox("JEO Editor could not start", String(error));
			app.quit();
		}
	});

	app.on("window-all-closed", () => {
		jobs.closeAll();
		app.quit();
	});
	app.on("before-quit", () => {
		jobs.closeAll();
		stopServer();
	});
}

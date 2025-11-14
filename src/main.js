const { app, BrowserWindow, ipcMain, dialog } = require("electron");
const path = require("path");
const fs = require("fs");
const { spawn, execFile, execFileSync } = require("child_process");
const net = require("net");

const fetch = (...args) =>
  import("node-fetch").then(({ default: fetchModule }) => fetchModule(...args));

let mainWindow;
let splashWindow;
let backendProcess;
let isAppQuitting = false;
const BACKEND_HOST = process.env.BACKEND_HOST || "127.0.0.1";
const BACKEND_PORT = Number(process.env.BACKEND_PORT || 8000);
const BACKEND_READY_TIMEOUT = Number(process.env.BACKEND_READY_TIMEOUT || 30000);
const BACKEND_READY_INTERVAL = Number(process.env.BACKEND_READY_INTERVAL || 400);
const IS_WINDOWS = process.platform === "win32";
const BACKEND_BINARY_NAME = "backend.exe";

const hasSingleInstanceLock = app.requestSingleInstanceLock();

if (!hasSingleInstanceLock) {
  console.warn("[MAIN] Another instance detected. Exiting new instance.");
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });
}

function getBackendRunner() {
  if (app.isPackaged) {
    const backendDir = path.join(process.resourcesPath, "backend");
    const executablePath = path.join(backendDir, BACKEND_BINARY_NAME);
    if (!fs.existsSync(executablePath)) {
      console.error(`[BACKEND] ${BACKEND_BINARY_NAME} not found at ${executablePath}`);
      return null;
    }

    return {
      command: executablePath,
      args: [],
      cwd: backendDir,
    };
  }

  const scriptPath = path.join(__dirname, "..", "backend", "main.py");
  if (!fs.existsSync(scriptPath)) {
    console.error(`[BACKEND] Flask backend missing at ${scriptPath}`);
    return null;
  }

  const pythonExecutable =
    process.env.PYTHON_PATH || (process.platform === "win32" ? "python" : "python3");

  return {
    command: pythonExecutable,
    args: [scriptPath],
    cwd: path.join(__dirname, "..", "backend"),
  };
}

function startBackend() {
  if (backendProcess) {
    return;
  }

  cleanupStaleBackendProcessesSync("pre-start");

  const runner = getBackendRunner();
  if (!runner) {
    return;
  }

  console.log("[BACKEND] Starting backend process:", runner.command);

  backendProcess = spawn(runner.command, runner.args, {
    cwd: runner.cwd,
    env: {
      ...process.env,
      FLASK_ENV: app.isPackaged ? "production" : "development",
    },
    stdio: "inherit",
    windowsHide: true,
  });

  backendProcess.on("error", (error) => {
    console.error("[BACKEND] Failed to start backend process", error);
  });

  backendProcess.on("exit", (code, signal) => {
    console.log(`[BACKEND] Backend exited (code=${code} signal=${signal})`);
    backendProcess = null;

    if (!isAppQuitting) {
      console.error("[BACKEND] Backend stopped unexpectedly.");
    }
  });
}

function waitForBackendReady({
  host = BACKEND_HOST,
  port = BACKEND_PORT,
  timeoutMs = BACKEND_READY_TIMEOUT,
  intervalMs = BACKEND_READY_INTERVAL,
} = {}) {
  return new Promise((resolve, reject) => {
    const startedAt = Date.now();

    const attempt = () => {
      if (Date.now() - startedAt >= timeoutMs) {
        reject(new Error(`Backend not reachable on ${host}:${port} after ${timeoutMs}ms`));
        return;
      }

      const socket = net.createConnection({ host, port });
      socket.setTimeout(intervalMs);

      socket.once("connect", () => {
        socket.end();
        resolve();
      });

      socket.once("error", () => {
        socket.destroy();
        setTimeout(attempt, intervalMs);
      });

      socket.once("timeout", () => {
        socket.destroy();
        setTimeout(attempt, intervalMs);
      });
    };

    attempt();
  });
}

function logTaskkillError(error, context) {
  if (!error) {
    return;
  }

  const exitCode =
    typeof error.code === "number"
      ? error.code
      : typeof error.status === "number"
        ? error.status
        : null;

  if (exitCode === 128 || exitCode === 2) {
    return; // Process not found
  }

  const reason = context ? ` during ${context}` : "";
  console.error(`[BACKEND] taskkill failed${reason}`, error);
}

function taskkillAsync(args, context) {
  execFile("taskkill", args, (error) => {
    logTaskkillError(error, context);
  });
}

function cleanupStaleBackendProcessesSync(context) {
  if (!(IS_WINDOWS && app.isPackaged)) {
    return;
  }

  try {
    execFileSync("taskkill", ["/IM", BACKEND_BINARY_NAME, "/T", "/F"]);
  } catch (error) {
    logTaskkillError(error, context);
  }
}

function stopBackend() {
  if (!backendProcess) {
    if (IS_WINDOWS && app.isPackaged) {
      taskkillAsync(["/IM", BACKEND_BINARY_NAME, "/T", "/F"], "cleanup-no-handle");
    }
    return;
  }

  const pid = backendProcess.pid;

  if (IS_WINDOWS && pid) {
    taskkillAsync(["/pid", String(pid), "/T", "/F"], "tracked-backend-tree");
    if (app.isPackaged) {
      taskkillAsync(["/IM", BACKEND_BINARY_NAME, "/T", "/F"], "image-cleanup");
    }
  } else {
    try {
      backendProcess.kill("SIGTERM");
    } catch (error) {
      console.error("[BACKEND] Failed to send SIGTERM to backend", error);
    }
  }

  backendProcess = null;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    focusable: true,
    alwaysOnTop: false,
    skipTaskbar: false,
  });

  mainWindow.loadFile(path.join(__dirname, "pages", "detect", "index.html"));
}

function createSplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    return;
  }

  splashWindow = new BrowserWindow({
    width: 420,
    height: 260,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    frame: false,
    show: true,
    transparent: false,
    alwaysOnTop: false,
    skipTaskbar: true,
  });

  splashWindow.loadFile(path.join(__dirname, "pages", "splash", "index.html"));
  splashWindow.on("closed", () => {
    splashWindow = null;
  });
}

function destroySplashWindow() {
  if (splashWindow && !splashWindow.isDestroyed()) {
    splashWindow.close();
  }
  splashWindow = null;
}

function clearRendererState() {
  const userDataPath = app.getPath("userData");
  const localStoragePath = path.join(userDataPath, "Local Storage");

  if (fs.existsSync(localStoragePath)) {
    try {
      fs.rmSync(localStoragePath, { recursive: true, force: true });
      console.log("[STARTUP] Local Storage cleared.");
    } catch (err) {
      console.error("[STARTUP] Failed to clear Local Storage", err);
    }
  }
}

app.whenReady().then(async () => {
  createSplashWindow();
  startBackend();

  try {
    await waitForBackendReady();
    console.log("[BACKEND] Ready to accept requests.");
  } catch (err) {
    console.error("[BACKEND] Backend failed to start in time", err);
    dialog.showErrorBox(
      "Backend belum siap",
      `Backend belum siap dalam waktu yang ditentukan. Beberapa fitur mungkin tidak bisa dipakai.\n\nDetail: ${err.message}`
    );
  }

  clearRendererState();
  destroySplashWindow();
  createWindow();
});

ipcMain.on("close-app", () => {
  console.log("[MAIN] Close app signal received. Quitting app...");
  app.quit();
});

app.on("before-quit", () => {
  isAppQuitting = true;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("app-closing");
  }
  stopBackend();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

ipcMain.handle("print-ticket", async () => {
  const tiketWindow = new BrowserWindow({
    width: 800,
    height: 600,
    show: true,
    webPreferences: {
      contextIsolation: true,
      preload: path.join(__dirname, "preload.js"),
    },
  });

  await tiketWindow.loadFile(
    path.join(__dirname, "template", "cobatiketdulureal.html")
  );
});

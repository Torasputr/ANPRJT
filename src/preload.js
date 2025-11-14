const { contextBridge, ipcRenderer } = require("electron");

console.log("[PRELOAD] preload.js loaded ✅");

contextBridge.exposeInMainWorld("electronAPI", {
  onAppClosing: (callback) => ipcRenderer.on("app-closing", callback),
  closeApp: () => ipcRenderer.send("close-app"),
  printTiket: () => ipcRenderer.invoke("print-ticket"),
  showTiket: () => ipcRenderer.invoke("show-tiket"),
  setTiketData: (callback) => ipcRenderer.on("set-tiket-data", callback),
  getVehicleInfo: (plate) => ipcRenderer.invoke("getVehicleInfo", plate),
});

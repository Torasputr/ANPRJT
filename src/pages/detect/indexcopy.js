const settings = JSON.parse(localStorage.getItem("deviceSettings"));
const portTimbangan = settings?.portTimbangan;
let finalPlate = "-";
let finalPlateCamera = null;
const user = JSON.parse(localStorage.getItem("user"));
let lastSensorStatus = "";
let hasSentGateA = false;
let hasSentGateC = false;
let finalPlateInterval = null;
let exitState = 0;

const camMasuk = settings?.camera1;
const camKeluar = settings?.camera2;

const openPortGate = async () => {
  const port = settings?.portGate;
  if (!port) return;

  await fetch("http://127.0.0.1:8000/open-port-gate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ portGate: port }),
  });
};

function showModal(
  type = "warning",
  message = "Terjadi kesalahan!",
  callback = null
) {
  const modalEl = document.getElementById("customModal");
  const messageEl = document.getElementById("customModalMessage");
  const okBtn = document.getElementById("customModalOkBtn");

  if (!modalEl || !messageEl || !okBtn) return;

  okBtn.className = "btn";

  if (type === "success") {
    okBtn.classList.add("btn-success");
  } else if (type === "danger") {
    okBtn.classList.add("btn-danger");
  } else {
    okBtn.classList.add("btn-warning");
  }

  messageEl.textContent = message;

  const modal = new bootstrap.Modal(modalEl);
  modal.show();

  // Ganti tombol lama dengan tombol baru (biar event gak numpuk)
  const newOkBtn = okBtn.cloneNode(true);
  okBtn.parentNode.replaceChild(newOkBtn, okBtn);

  // Handler klik OK
  newOkBtn.addEventListener("click", () => {
    modal.hide();
    if (typeof callback === "function") callback();
  });

  // ⏱️ Kalau modal sukses, auto-close setelah 1.5 detik dan lanjut
  if (type === "success") {
    setTimeout(() => {
      modal.hide();
      if (typeof callback === "function") callback();
    }, 1500);
  }
}

function sendGateCommand(command) {
  const settings = JSON.parse(localStorage.getItem("deviceSettings"));
  const portGate = settings?.portGate;
  if (!portGate) return;

  const url = `http://127.0.0.1:8000/send-gate-${command.toLowerCase()}`;

  fetch(url, {
    method: "POST",
  })
    .then((res) => res.json())
    .then((data) => {
      if (!data.status || data.status !== "success") {
        console.warn(`[GATE] Gagal kirim perintah ${command}:`, data);
      } else {
        console.log(`[GATE] Perintah ${command} berhasil dikirim`);
      }
    })
    .catch((err) => console.error(`[GATE] Error kirim ${command}:`, err));
}

async function resetFinalPlate() {
  try {
    await fetch("http://127.0.0.1:8000/reset_plate", { method: "POST" });
    console.log("[RESET] Final plate direset.");
  } catch (e) {
    console.error("[RESET] Gagal reset final plate:", e);
  }
}

function startCameraFeeds() {
  const settings = JSON.parse(localStorage.getItem("deviceSettings"));
  const cam1 = settings?.camera1 ?? 0;
  const cam2 = settings?.camera2 ?? 1;

  const img1 = document.getElementById("cameraFeed1");
  const img2 = document.getElementById("cameraFeed2");

  if (img1) img1.src = `http://127.0.0.1:8000/video_feed_infer/${cam1}`;
  if (img2) img2.src = `http://127.0.0.1:8000/video_feed_infer/${cam2}`;
}

async function loadLatestWeighings() {
  try {
    const res = await fetch("http://127.0.0.1:8000/get_recent_history");
    const data = await res.json();
    const tbody = document.getElementById("historyTableBody");
    tbody.innerHTML = "";

    if (!Array.isArray(data) || data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted">Belum ada data penimbangan</td></tr>`;
      return;
    }

    const lastFive = data.slice(-5).reverse();

    lastFive.forEach((item, index) => {
      const w1 = item.weight1 !== null ? `${item.weight1} kg` : "-";
      const w2 = item.weight2 !== null ? `${item.weight2} kg` : "-";
      const n = item.net_weight !== null ? `${item.net_weight} kg` : "-";
      const t1 = item.timestamp1 || "-";
      const t2 = item.timestamp2 || "-";
      const status = item.status || "-";

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${index + 1}</td>
        <td>${item.plate || "-"}</td>
        <td>${item.company || "-"}</td>
        <td>${status}</td>
        <td>${n}</td>
        <td>${w1}</td>
        <td>${t1}</td>
        <td>${w2}</td>
        <td>${t2}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error("Gagal load history:", err);
    const tbody = document.getElementById("historyTableBody");
    tbody.innerHTML = `<tr><td colspan="9" class="text-danger text-center">Gagal memuat data</td></tr>`;
  }
}

function startWeightPolling() {
  const display = document.getElementById("weightDisplay");
  if (!display || !portTimbangan) return;

  setInterval(async () => {
    try {
      const res = await fetch(
        `http://127.0.0.1:8000/read-weight/${portTimbangan}`
      );
      const data = await res.json();
      const weight = data.weight;

      if (weight !== null) {
        display.innerText = `${weight} kg`;
      } else {
        display.innerText = "0 kg";
      }
    } catch (err) {
      console.error("Gagal baca berat:", err);
      display.innerText = "-";
    }
  }, 1000);
}

async function loadFinalPlate() {
  try {
    const res = await fetch("http://127.0.0.1:8000/final_plate");
    const data = await res.json();
    const plate = data.plate || "-";
    const camera = data.camera;

    if (plate !== "-" && plate !== finalPlate) {
      finalPlate = plate;
      finalPlateCamera = camera;

      console.log(`[FINAL PLATE] Plate: ${plate}, from Camera: ${camera}`);
    }

    const plateEl = document.getElementById("finalPlate");
    if (plateEl) plateEl.innerText = finalPlate;
  } catch (e) {
    console.error("[FINAL PLATE] Error:", e);
  }
}

async function checkAndSendGateA(finalPlate) {
  if (!finalPlate || finalPlate === "-") return;

  try {
    // Ambil status sensor TERBARU dulu
    const settings = JSON.parse(localStorage.getItem("deviceSettings"));
    const sensorPort = settings?.portGate;

    const sensorRes = await fetch(
      `http://127.0.0.1:8000/read-sensor/${sensorPort}`
    );
    const sensorData = await sensorRes.json();
    const sensorStatus = sensorData.status;

    if (sensorStatus !== "0111") {
      console.log("[CHECK] Kendaraan tidak terdeteksi. Tidak kirim gate A.");
      return;
    }

    // Cek plat nomor ke backend
    const res = await fetch(
      `http://127.0.0.1:8000/check_plate_status/${finalPlate}`
    );
    const data = await res.json();

    if (data.status === "done" || data.status === "ready_to_exit") {
      console.log(`[CHECK] Plat ${finalPlate} valid.`);

      const user = JSON.parse(localStorage.getItem("user"));

      await fetch("http://127.0.0.1:8000/init-weighing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate: finalPlate,
          created_by: user?.username,
        }),
      });
      localStorage.setItem("finalPlate", finalPlate);
      sendGateCommand("A");

      showModal("success", "Plat ditemukan. Membuka gate...", () => {
        window.location.href = "./weight.html";
      });

      hasSentGateA = true;
    } else {
      console.log(`[CHECK] Plat ${finalPlate} belum terdaftar.`);

      showModal(
        "warning",
        `Plat ${finalPlate} belum terdaftar. Arahkan ke halaman registrasi...`,
        () => {
          window.location.href = "../register/index.html";
        }
      );
    }
  } catch (e) {
    console.error("[CHECK] Gagal cek plat atau sensor:", e);
  }
}

function pollSensorStatus() {
  const settings = JSON.parse(localStorage.getItem("deviceSettings"));
  const sensorPort = settings?.portGate;
  const statusEl = document.getElementById("sensorStatus");

  const camMasuk = settings?.camera1;
  const camKeluar = settings?.camera2;

  if (!sensorPort) {
    console.warn("[SENSOR] Port belum disetting");
    return;
  }

  setInterval(async () => {
    try {
      const res = await fetch(
        `http://127.0.0.1:8000/read-sensor/${sensorPort}`
      );
      const data = await res.json();
      const status = data.status;
      console.log("[SENSOR][RAW] Status sensor terkini:", status);

      // ✅ Tampilkan status ke UI
      if (statusEl) {
        statusEl.innerText = status;
        statusEl.className = "badge";
        statusEl.classList.add(
          ["0111", "1110"].includes(status) ? "bg-success" : "bg-secondary"
        );
      }

      // ✅ Ambil info plat & asal kamera
      const plateRes = await fetch("http://127.0.0.1:8000/final_plate");
      const plateData = await plateRes.json();
      const finalPlate = plateData.plate;
      const cameraSource = plateData.camera;

      // ✅ A. DETEKSI MASUK → kamera 1 + status 0111
      if (
        status === "0111" &&
        lastSensorStatus !== "0111" &&
        !hasSentGateA &&
        finalPlate &&
        finalPlate !== "-" &&
        cameraSource === camMasuk
      ) {
        console.log(
          "[MASUK] Plat valid dan sensor 0111 dari kamera masuk:",
          finalPlate
        );
        await checkAndSendGateA(finalPlate);
        hasSentGateA = true;
      }

      // ✅ B. DETEKSI KELUAR → kamera 2 + status 1110
      if (
        exitState === 0 &&
        status === "1110" &&
        finalPlate &&
        finalPlate !== "-" &&
        cameraSource === camKeluar &&
        !hasSentGateC
      ) {
        console.log("[KELUAR] Step 1: 1110 → Kirim C dari kamera keluar");
        sendGateCommand("C");
        exitState = 1;
        hasSentGateC = true;
      } else if (exitState === 1 && status === "1100") {
        console.log("[KELUAR] Step 2: 1100 terdeteksi");
        exitState = 2;
      } else if (exitState === 2 && status === "1101") {
        console.log("[KELUAR] Step 3: 1101 → Kirim D dan redirect");
        exitState = 3;

        setTimeout(() => {
          sendGateCommand("D");
          showModal("success", "Kendaraan keluar. Menutup gate...", () => {
            window.location.href = "./weight2.html";
          });
        }, 1000);
      }

      lastSensorStatus = status;
    } catch (err) {
      console.error("[SENSOR] Gagal baca status:", err);
      if (statusEl) {
        statusEl.innerText = "ERROR";
        statusEl.className = "badge bg-danger";
      }
    }
  }, 300);
}

function startPlatePolling() {
  if (finalPlateInterval) clearInterval(finalPlateInterval);

  finalPlateInterval = setInterval(loadFinalPlate, 1000);
}

document.addEventListener("DOMContentLoaded", async () => {
  await openPortGate();
  sendGateCommand("B");
  sendGateCommand("D");
  await resetFinalPlate();
  hasSentGateA = false;

  const user = JSON.parse(localStorage.getItem("user"));
  if (!user) {
    showModal(
      "warning",
      "Anda belum login. Silakan login terlebih dahulu.",
      () => {
        window.location.href = "../login/index.html";
      }
    );
    return;
  }

  const settings = JSON.parse(localStorage.getItem("deviceSettings"));
  const isSettingsValid =
    settings &&
    settings.camera1 !== undefined &&
    settings.camera2 !== undefined &&
    settings.portGate &&
    settings.portTimbangan;

  if (!isSettingsValid) {
    showModal(
      "warning",
      "Pengaturan perangkat belum diisi. Silakan isi terlebih dahulu.",
      () => {
        window.location.href = "../settings/index.html";
      }
    );
    return;
  }

  console.log("User & settings valid, lanjut...");

  startCameraFeeds();
  startWeightPolling();
  loadLatestWeighings();
  startPlatePolling();
  pollSensorStatus();
});

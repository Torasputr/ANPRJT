let user = null;
let settings = null;
let cam1, cam2, img1, img2;
let finalPlate = "-";
let lastSensorStatus = "";
let portGate = settings?.portGate;
let portTimbangan = null;
let sendGateAStatus = false;

async function sendGateB() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-b", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateD() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-d", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateD() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-d", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateE() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-e", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateG() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-g", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateJ() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-j", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateL() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-l", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateI() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-i", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateK() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-k", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateF() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-f", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

async function sendGateH() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-h", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah B berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah B:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah B:", err);
  }
}

function showModal(
  type,
  message,
  callback = null,
  autoClose = false,
  delay = 2000
) {
  const modal = new bootstrap.Modal(document.getElementById("loginModal"));
  const okBtn = document.getElementById("modalOkBtn");

  const header = document.querySelector("#loginModal .modal-header");
  header.className = "modal-header bg-warning";
  okBtn.classList.add("btn-warning");

  const body = document.querySelector("#loginModal .modal-body");
  body.textContent = message;

  if (!autoClose) {
    // default: manual close
    okBtn.onclick = () => {
      modal.hide();
      if (typeof callback === "function") callback();
    };
  } else {
    // auto-close without button
    okBtn.style.display = "none"; // sembunyikan tombol OK
    setTimeout(() => {
      modal.hide();
      if (typeof callback === "function") callback();
    }, delay);
  }

  modal.show();
}

function checkLoginStatus() {
  user = JSON.parse(localStorage.getItem("user"));

  if (!user || !user.username) {
    showModal("warning", "Anda harus login terlebih dahulu.", () => {
      window.location.href = "../login/index.html";
    });
  } else {
    console.log("User sudah login:", user.username);
    checkSettings();
  }
}

function checkSettings() {
  settings = JSON.parse(localStorage.getItem("deviceSettings"));

  if (!settings || Object.keys(settings).length === 0) {
    showModal(
      "warning",
      "Pengaturan perangkat belum diisi. Silakan ke halaman settings.",
      () => {
        window.location.href = "../settings/index.html";
      }
    );
  } else {
    console.log("Pengaturan ditemukan:", settings);
    portGate = settings.portGate; // Assign portGate from settings
    portTimbangan = settings.portTimbangan; // Assign portTimbangan from settings
    startApp();
  }
}

function startCameraFeeds() {
  cam1 = settings?.camera1 ?? 0; // Default kamera pertama
  cam2 = settings?.camera2 ?? 1; // Default kamera kedua

  img1 = document.getElementById("cameraFeed1");
  img2 = document.getElementById("cameraFeed2");

  if (img1) img1.src = `http://127.0.0.1:8000/video_feed_infer/${cam1}`;
  if (img2) img2.src = `http://127.0.0.1:8000/video_feed_infer/${cam2}`;
}

async function loadLatestWeighings() {
  try {
    const res = await fetch("http://127.0.0.1:8000/get_recent_history");
    const data = await res.json();
    const tbody = document.getElementById("historyTableBody");
    tbody.innerHTML = ""; // Bersihkan tabel sebelum memasukkan data

    if (!Array.isArray(data) || data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted">Belum ada data penimbangan</td></tr>`;
      return;
    }

    const lastFive = data.slice(0, 5); // Ambil 5 data terbaru

    lastFive.forEach((item, index) => {
      const w1 = item.weight1 !== null ? `${item.weight1} kg` : "-";
      const w2 = item.weight2 !== null ? `${item.weight2} kg` : "-";
      const n = item.net_weight !== null ? `${item.net_weight} kg` : "-";
      const t1 = item.timestamp1 || "-";
      const t2 = item.timestamp2 || "-";
      const status = item.status || "-";

      const tr = document.createElement("tr");

      // Tambahkan warna latar baris berdasarkan status
      if (status.toLowerCase() === "done") {
        tr.classList.add("table-success"); // hijau
      } else if (status.toLowerCase() === "in_progress") {
        tr.classList.add("table-warning"); // kuning
      }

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

async function checkAndStoreFinalPlate() {
  // Ambil plat nomor terakhir yang terdeteksi
  const plateRes = await fetch("http://127.0.0.1:8000/final_plate");
  const plateData = await plateRes.json();
  const plate = plateData.plate || "-";

  if (plate === "-" || !plate) return; // Jika plat tidak terdeteksi, keluar

  // Simpan plat nomor yang terdeteksi ke finalPlate
  finalPlate = plate;
  console.log("[FINAL PLATE] Plat valid ditemukan:", plate);
  localStorage.setItem("finalPlate", plate); // Menyimpan di localStorage

  // Tampilkan plat nomor pada elemen weightDisplay
  const plateDisplayElement = document.getElementById("finalPlate");
  if (plateDisplayElement) {
    plateDisplayElement.innerText = `${finalPlate}`;
  }
}

// FUNCTIONALITY: Mulai Aplikasi
function startApp() {
  console.log("Aplikasi dimulai...");
  startCameraFeeds();
  console.log("Camera dimulai");
}

function sendGateCommand(command) {
  fetch(`http://127.0.0.1:8000/send-gate-${command.toLowerCase()}`, {
    method: "POST",
  })
    .then((res) => res.json())
    .then((data) => {
      if (data.status === "success") {
        console.log(`[GATE] Perintah ${command} berhasil dikirim`);
      } else {
        console.warn(`[GATE] Gagal kirim perintah ${command}:`, data);
      }
    })
    .catch((err) => console.error(`[GATE] Error kirim ${command}:`, err));
}

async function checkAndSendGateA() {
  // Pastikan finalPlate ada dan valid
  if (!finalPlate || finalPlate === "-") return;

  // Ambil status sensor
  const sensorRes = await fetch(
    `http://127.0.0.1:8000/read-sensor/${portGate}`
  );
  const sensorData = await sensorRes.json();
  const status = sensorData.status;

  // Cek apakah status sensor adalah 0111 (kendaraan masuk)
  if (status === "0111") {
    // Cek apakah plat nomor ada di database
    const plateRes = await fetch(
      `http://127.0.0.1:8000/check_plate_status/${finalPlate}`
    );
    const plateData = await plateRes.json();
    console.log(plateData);

    // Debugging log untuk melihat status plat nomor
    console.log("[DEBUG] Plat data status:", plateData.status);

    // Jika plat nomor tidak ditemukan di database
    if (plateData.status === "new") {
      showModal(
        "warning",
        `Plat nomor ${finalPlate} tidak terdaftar. Silakan daftar ulang.`,
        () => {
          window.location.href = "../register/index.html"; // Arahkan ke halaman registrasi
        }
      );
    } else if (plateData.status !== "in_progress") {
      // Jika plat nomor ditemukan, dan statusnya bukan 'in_progress'
      // Kirim perintah membuka gate A
      console.log(plateData.status);
      sendGateAStatus = true;
      await sendGateCommand("A");
      await sendGateCommand("G");
      await sendGateCommand("I");
      await sendGateCommand("L");

      // Panggil API untuk inisialisasi penimbangan pertama (init-weighing)
      await fetch("http://127.0.0.1:8000/init-weighing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plate: finalPlate, created_by: user?.username }),
      });

      // Tampilkan modal bahwa plat nomor ditemukan
      showModal(
        "success",
        `Plat ${finalPlate} terdeteksi. Membuka gate...`,
        () => {
          window.location.href = "./weight.html";
        },
        true
      );
    } else {
      // Plat nomor masih dalam proses
      showModal(
        "warning",
        `Plat nomor ${finalPlate} sedang dalam penimbangan dan belum keluar.`,
        true
      );
    }
  } else {
    console.log(
      "[SENSOR] Status sensor tidak sesuai untuk memasukkan kendaraan."
    );
  }
}

async function checkAndSendGateC() {
  if (!finalPlate || finalPlate === "-") {
    console.error("Plat nomor tidak ditemukan!");
    return;
  }

  try {
    // Step 1: Check sensor status
    const sensorRes = await fetch(
      `http://127.0.0.1:8000/read-sensor/${portGate}`
    );
    const sensorData = await sensorRes.json();
    const status = sensorData.status;

    // Step 2: If sensor status is 1101, proceed to check weighings
    if (status === "1101") {
      // Step 3: Check if final plate exists in weighings table and its status is in_progress
      const plateRes = await fetch(
        `http://127.0.0.1:8000/check_plate_in_weighings/${finalPlate}`
      );
      const plateData = await plateRes.json();

      // Step 4: If plate exists in weighings and status is in_progress, send command C
      if (plateData.success && plateData.status === "in_progress") {
        await Promise.all([
          console.log("Kirim Sinyal J"),
          sendGateCommand("J"),
          console.log("Kirim Sinyal E"),
          sendGateCommand("E"),
          console.log("Kirim Sinyal C"),
          sendGateCommand("C"),
        ]);

        // Step 5: Show modal to inform user that vehicle is ready to exit
        showModal(
          "success",
          `Plat ${finalPlate} sudah siap keluar. Membuka gate...`,
          () => {
            window.location.href = "./weight2.html";
          },
          true
        );
      } else {
        // If plate is not found or not in progress, show error
        showModal(
          "warning",
          `Plat ${finalPlate} tidak dalam status in_progress atau tidak ditemukan.`,
          true
        );
      }
    } else {
      console.log("[SENSOR] Status sensor tidak sesuai (bukan 1101).");
    }
  } catch (err) {
    console.error("Error checking sensor or plate status:", err);
  }
}

function pollSensorStatus() {
  setInterval(async () => {
    try {
      // Ambil status sensor dari backend
      const sensorRes = await fetch(
        `http://127.0.0.1:8000/read-sensor/${portGate}`
      );
      const sensorData = await sensorRes.json();
      const status = sensorData.status;

      console.log("[SENSOR][LIVE] Status sensor terkini:", status);

      // Periksa jika status sensor 0111
      if ((status === "0111") & (sendGateAStatus === false)) {
        // Cek dan kirim command A untuk plat nomor yang valid
        await checkAndSendGateA();
      } else if (status === "1101") {
        await checkAndSendGateC();
      }
    } catch (err) {
      console.error("[SENSOR] Error polling:", err);
    }
  }, 300); // Polling setiap 100ms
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

function showManualPlateInput() {
  document.getElementById("manualPlateForm").classList.remove("d-none");
}

function submitManualPlate() {
  const input = document
    .getElementById("manualPlateInput")
    .value.trim()
    .toUpperCase();

  // Validasi format plat (boleh kamu sesuaikan regex-nya)
  const match = input
    .replace(/\s+/g, "")
    .match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{2,3})$/);
  if (!match) {
    alert("Format plat nomor tidak valid. Contoh: B 1234 XYZ");
    return;
  }

  const formattedPlate = `${match[1]} ${match[2]} ${match[3]}`;
  finalPlate = formattedPlate;
  localStorage.setItem("finalPlate", formattedPlate);

  // Update UI
  const plateDisplay = document.getElementById("finalPlate");
  if (plateDisplay) plateDisplay.innerText = formattedPlate;

  showModal("success", `Plat manual disimpan: ${formattedPlate}`);
}

// 🚀 Cek login saat DOM siap
document.addEventListener("DOMContentLoaded", () => {
  sendGateB();
  sendGateD();
  sendGateF();
  sendGateH();
  sendGateI();
  sendGateK();
  checkLoginStatus();
  checkSettings();
  localStorage.setItem("finalPlate", "-");
  fetch("http://127.0.0.1:8000/reset_plate", {
    method: "POST",
  })
    .then((response) => response.json())
    .then((data) => {
      if (data.status === "reset_success") {
        console.log("Final plate berhasil direset");
      }
    })
    .catch((error) => {
      console.error("Gagal mereset final plate:", error);
    });
  console.log("Aplikasi Dimulai");
  console.log("Start Camera Feed");
  startCameraFeeds();
  console.log("Load 5 latest weighings");
  loadLatestWeighings();
  console.log("Poll Sensor");
  startWeightPolling();
  pollSensorStatus();
  setInterval(() => {
    console.log("Checking");
    checkAndStoreFinalPlate();
  }, 300);
});

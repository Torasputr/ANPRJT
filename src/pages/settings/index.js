async function loadCameraOptions() {
  try {
    console.log("Loading Option Camera");
    const response = await fetch("http://127.0.0.1:8000/list-cameras");
    const cameras = await response.json();
    console.log("Detected Cameras: ", cameras);

    const camera1Select = document.getElementById("camera1");
    const camera2Select = document.getElementById("camera2");

    cameras.forEach((cam) => {
      const option1 = new Option(cam.name, cam.id);
      const option2 = new Option(cam.name, cam.id);
      camera1Select.add(option1);
      camera2Select.add(option2);
    });
    console.log("Loading Option Camera Sukses");
  } catch (e) {
    console.error("Gagal load daftar kamera: ", e);
  }
}

async function loadPortOptions() {
  try {
    console.log("Loading Option Ports");
    const response = await fetch("http://127.0.0.1:8000/list-ports");
    const ports = await response.json();
    console.log("Detected Ports: ", ports);

    const portTimbanganSelect = document.getElementById("portTimbangan");
    const portGateSelect = document.getElementById("portGate");

    ports.forEach((port) => {
      const option1 = new Option(
        `${port.device} - ${port.description}`,
        port.device
      );
      const option2 = new Option(
        `${port.device} - ${port.description}`,
        port.device
      );
      portTimbanganSelect.add(option1);
      portGateSelect.add(option2);
    });

    console.log("Loading Option Ports Sukses");
  } catch (e) {
    console.error("Gagal load daftar port: ", e);
  }
}

function updateCameraPreview(cameraNumber, cameraId) {
  console.log(`Updating Preview Camera ${cameraNumber}`);
  const preview = document.getElementById(`previewCam${cameraNumber}`);
  preview.src = `http://127.0.0.1:8000/video_feed_raw/${cameraId}`;
  console.log(`Done Updating Preview Camera ${cameraNumber}`);
}

async function saveSettings() {
  const camera1 = document.getElementById("camera1").value;
  const camera2 = document.getElementById("camera2").value;
  const portTimbangan = document.getElementById("portTimbangan").value;
  const portGate = document.getElementById("portGate").value;

  const settings = { camera1, camera2, portTimbangan, portGate };

  // Simpan di localStorage
  localStorage.setItem("deviceSettings", JSON.stringify(settings));

  // Kirim juga ke backend Flask
  try {
    await fetch("http://127.0.0.1:8000/save-settings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(settings),
    });
    console.log("[BACKEND] Settings saved successfully.");
  } catch (e) {
    console.error("[BACKEND] Gagal simpan settings ke backend:", e);
  }

  showModalSuccess("Konfigurasi Berhasil Disimpan");
  window.location.href = "../detect/index.html";
}

async function testPort(selectedPort, resultDivId) {
  if (!selectedPort) {
    document.getElementById(
      resultDivId
    ).innerHTML = `<span class="text-danger">Belum pilih port.</span>`;
    return;
  }

  try {
    const response = await fetch(
      `http://127.0.0.1:8000/test-port/${selectedPort}`
    );
    const result = await response.json();

    const resultDiv = document.getElementById(resultDivId);
    if (result.status === "success") {
      resultDiv.innerHTML = `<span class="text-success">Port ${selectedPort} berhasil dibuka!</span>`;
    } else {
      resultDiv.innerHTML = `<span class="text-danger">Gagal buka port ${selectedPort}: ${result.reason}</span>`;
    }
  } catch (e) {
    console.error(`Gagal test port ${selectedPort}:`, e);
    const resultDiv = document.getElementById(resultDivId);
    resultDiv.innerHTML = `<span class="text-danger">Gagal test port. Server tidak responsif.</span>`;
  }
}

async function testPortGateExtended() {
  const selectedPort = document.getElementById("portGate").value;
  if (!selectedPort) {
    document.getElementById(
      "test-port-gate-result"
    ).innerHTML = `<span class="text-danger">Belum pilih port Gate.</span>`;
    return;
  }

  try {
    const response = await fetch(
      `http://127.0.0.1:8000/test-port-gate/${selectedPort}`
    );
    const result = await response.json();

    const resultDiv = document.getElementById("test-port-gate-result");
    if (result.status === "success") {
      resultDiv.innerHTML = `<span class="text-success">Port Gate ${selectedPort} berhasil diuji!</span>`;
    } else {
      resultDiv.innerHTML = `<span class="text-danger">Gagal test port Gate ${selectedPort}: ${result.reason}</span>`;
    }
  } catch (e) {
    console.error(`Gagal test port gate ${selectedPort}:`, e);
    const resultDiv = document.getElementById("test-port-gate-result");
    resultDiv.innerHTML = `<span class="text-danger">Gagal test port. Server tidak responsif.</span>`;
  }
}

// 🔧 Modal Utilities
function resetModalStyles() {
  const header = document.querySelector(".modal-header");
  const okBtn = document.getElementById("customModalOkBtn");

  header.classList.remove("bg-danger", "bg-warning", "bg-success");
  okBtn.classList.remove("btn-danger", "btn-warning", "btn-success");
}

function showModalSuccess(message, callback) {
  resetModalStyles();
  document.getElementById("customModalLabel").textContent = "Berhasil";
  document.getElementById("customModalMessage").textContent = message;
  document.querySelector(".modal-header").classList.add("bg-success");
  document.getElementById("customModalOkBtn").classList.add("btn-success");

  const modal = new bootstrap.Modal(document.getElementById("customModal"));
  modal.show();
  document.getElementById("customModalOkBtn").onclick = () => {
    modal.hide();
    if (callback) callback();
  };
}

function showModalFailure(message, callback) {
  resetModalStyles();
  document.getElementById("customModalLabel").textContent = "Gagal";
  document.getElementById("customModalMessage").textContent = message;
  document.querySelector(".modal-header").classList.add("bg-danger");
  document.getElementById("customModalOkBtn").classList.add("btn-danger");

  const modal = new bootstrap.Modal(document.getElementById("customModal"));
  modal.show();
  document.getElementById("customModalOkBtn").onclick = () => {
    modal.hide();
    if (callback) callback();
  };
}

// FUNCTIONS

document.addEventListener("DOMContentLoaded", () => {
  console.log("Settings Page Loaded");

  document.getElementById("portTimbangan").addEventListener("change", (e) => {
    const selectedPort = e.target.value;
    testPort(selectedPort, "test-port-timbangan-result");
  });

  document.getElementById("portGate").addEventListener("change", (e) => {
    const selectedPort = e.target.value;
    testPortGateExtended();
  });

  loadCameraOptions();
  loadPortOptions(); // <-- tambahin ini

  document.getElementById("camera1").addEventListener("change", (e) => {
    updateCameraPreview(1, e.target.value);
  });

  document.getElementById("camera2").addEventListener("change", (e) => {
    updateCameraPreview(2, e.target.value);
  });

  document.getElementById("settings-form").addEventListener("submit", (e) => {
    e.preventDefault();
    saveSettings();
  });
});


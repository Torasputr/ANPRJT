let sensorInterval = null;
let weightInterval = null;
let exitInterval = null;

let lastWeight = null;
let stableCount = 0;
let gateSequenceState = 0;
let exitState = 0;

let isWeightSaved = false;

const settings = JSON.parse(localStorage.getItem("deviceSettings"));
const portGate = settings?.portGate;
const portTimbangan = settings?.portTimbangan;

async function loadVehicleInfo() {
  const finalPlate = localStorage.getItem("finalPlate");
  console.log(finalPlate);
  if (!finalPlate || finalPlate === "-") return;
  try {
    const res = await fetch(
      `http://127.0.0.1:8000/get_vehicle_detail/${finalPlate}`
    );
    const data = await res.json();
    console.log(data);

    if (!res.ok || data.success === false) {
      console.warn("Data kendaraan tidak ditemukan:", data.message);
      return;
    }

    document.getElementById("infoPlate").innerText = data.plate || "-";
    document.getElementById("infoCompany").innerText = data.company || "-";
    document.getElementById("infoGoods").innerText = data.goods || "-";
    document.getElementById("infoDriver").innerText = data.driver || "-";
    document.getElementById("infoLambung").innerText = data.lambung || "-";

    const now = new Date();
    document.getElementById("infoTimestamp").innerText = now.toLocaleString();
    localStorage.setItem("timestamp_weight1", now.toISOString());
  } catch (err) {
    console.error("Gagal load info kendaraan:", err);
  }
}

async function sendGateB() {
  try {
    await fetch("http://127.0.0.1:8000/send-gate-b", { method: "POST" });
    console.log("[GATE] Sinyal B dikirim (tutup gate masuk)");
  } catch (e) {
    console.error("Gagal kirim sinyal B:", e);
  }
}

async function sendGateC() {
  try {
    await fetch("http://127.0.0.1:8000/send-gate-c", { method: "POST" });
    console.log("[GATE] Sinyal C dikirim (buka gate keluar)");
  } catch (e) {
    console.error("Gagal kirim sinyal C:", e);
  }
}

async function sendGateD() {
  try {
    await fetch("http://127.0.0.1:8000/send-gate-d", { method: "POST" });
    console.log("[GATE] Sinyal D dikirim (tutup gate keluar)");
    window.location.href = "../detect/index.html";
  } catch (e) {
    console.error("Gagal kirim sinyal D:", e);
  }
}

async function sendGateE() {
  try {
    await fetch("http://127.0.0.1:8000/send-gate-e", { method: "POST" });
    console.log("[GATE] Sinyal D dikirim (tutup gate keluar)");
  } catch (e) {
    console.error("Gagal kirim sinyal D:", e);
  }
}

async function sendGateF() {
  try {
    await fetch("http://127.0.0.1:8000/send-gate-f", { method: "POST" });
    console.log("[GATE] Sinyal D dikirim (tutup gate keluar)");
  } catch (e) {
    console.error("Gagal kirim sinyal D:", e);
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

async function sendGateI() {
  try {
    await fetch("http://127.0.0.1:8000/send-gate-i", { method: "POST" });
    console.log("[GATE] Sinyal D dikirim (tutup gate keluar)");
  } catch (e) {
    console.error("Gagal kirim sinyal D:", e);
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

function startWeighing() {
  weightInterval = setInterval(async () => {
    try {
      const res = await fetch(
        `http://127.0.0.1:8000/read-weight/${portTimbangan}`
      );
      const data = await res.json();
      const weight = data?.weight;

      if (!isNaN(weight)) {
        document.getElementById("weightDisplay").innerText = `${weight} kg`;

        if (lastWeight !== null && Math.abs(weight - lastWeight) < 5) {
          stableCount++;
        } else {
          stableCount = 0;
        }

        lastWeight = weight;

        if (stableCount >= 3 && !isWeightSaved) {
          clearInterval(weightInterval);
          isWeightSaved = true;

          console.log(`[WEIGHT] Stabil di ${weight} kg`);

          const plate = localStorage.getItem("finalPlate");
          const timestamp = new Date().toISOString();
          await saveFirstWeight(plate, weight, timestamp);

          await sendGateF();
          await sendGateI();
          await sendGateC();
          startExitSequenceWatcher();
        }
      }
    } catch (err) {
      console.error("[WEIGHT] Gagal membaca:", err);
    }
  }, 1000);
}

function startExitSequenceWatcher() {
  exitInterval = setInterval(async () => {
    try {
      const res = await fetch(`http://127.0.0.1:8000/read-sensor/${portGate}`);
      const data = await res.json();
      const status = data?.status || "";

      console.log("[SENSOR][EXIT] Status:", status);

      if (exitState === 0 && status === "1110") {
        console.log("✅ Exit Step 1: 1110 terdeteksi");
        exitState = 1;
      } else if (exitState === 1 && status === "1100") {
        console.log("✅ Exit Step 2: 1100 terdeteksi");
        exitState = 2;
      } else if (exitState === 2 && status === "1101") {
        console.log("✅ Exit Step 3: 1101 terdeteksi");
        clearInterval(exitInterval);

        // Delay 1 detik lalu kirim D
        setTimeout(sendGateD, 1000);
      }
    } catch (e) {
      console.error("[SENSOR][EXIT] Gagal baca status:", e);
    }
  }, 500);
}

async function checkSensorStatus() {
  try {
    const res = await fetch(`http://127.0.0.1:8000/read-sensor/${portGate}`);
    const data = await res.json();
    const status = data?.status || "";

    console.log("[SENSOR][WEIGHT1] Status:", status);

    if (gateSequenceState === 0 && status === "0111") {
      console.log("✅ Step 1: 0111 terdeteksi");
      gateSequenceState = 1;
    } else if (gateSequenceState === 1 && status === "0011") {
      console.log("✅ Step 2: 0011 terdeteksi");
      gateSequenceState = 2;
    } else if (gateSequenceState === 2 && status === "1011") {
      console.log("✅ Step 3: 1011 terdeteksi");
      gateSequenceState = 3;

      clearInterval(sensorInterval);

      setTimeout(async () => {
        await sendGateJ();
        await sendGateE();
        await sendGateB();
        startWeighing();
      }, 1000);
    }
  } catch (e) {
    console.error("Gagal membaca status sensor:", e);
  }
}

async function generateAndPrintTicket(plate) {
  try {
    const res = await fetch(
      `http://127.0.0.1:8000/generate_ticket_data/${plate}`
    );
    const data = await res.json();

    if (res.ok && window.electronAPI?.printTiket) {
      console.log("[TICKET] Data tiket diterima:", data);

      localStorage.setItem(
        "tiketData",
        JSON.stringify({
          admin: JSON.parse(localStorage.getItem("user"))?.username ?? "-",
          ticketNumber: data.ticketNumber,
          plate: data.plate,
          company: data.company,
          goods: data.goods,
          driver: data.driver,
          weight1: data.weight1,
          weight2: data.weight2,
          netto: data.netto,
          weight1_time: data.date1,
          weight2_time: data.date2,
          printing_id: data.printing_id,
        })
      );

      console.log("[TICKET] Mencetak tiket...");
      window.electronAPI.printTiket();
    } else {
      console.warn("[TICKET] Tidak bisa cetak tiket:", data.message);
    }
  } catch (err) {
    console.error("[TICKET] Gagal ambil/generate data tiket:", err);
  }
}

const username = JSON.parse(localStorage.getItem("user"))?.username;
console.log(username);

async function saveFirstWeight(plate, weight, timestamp) {
  try {
    const res = await fetch("http://127.0.0.1:8000/save-first-weight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plate, weight, timestamp, username }),
    });
    const data = await res.json();
    console.log(data);
    const id = data.id;
    console.log(id);
    if (res.ok) {
      console.log("[DB] Berat pertama berhasil disimpan:", data.message);

      await generateAndPrintTicket(id);
    } else {
      console.warn("[DB] Gagal simpan berat:", data.message);
    }
  } catch (e) {
    console.error("[DB] Error saat simpan berat:", e);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  if (!portGate || !portTimbangan) {
    alert("Port belum dikonfigurasi! Cek halaman Settings.");
    return;
  }

  gateSequenceState = 0;
  exitState = 0;

  console.log("Load Vehicla Info");

  loadVehicleInfo();
  sensorInterval = setInterval(checkSensorStatus, 500);
});

let finalPlate = localStorage.getItem("finalPlate");

let sensorStatus = ""; // Untuk menyimpan status sensor terakhir
let exitState = 0; // Untuk melacak status urutan gerbang
let sensorInterval = null;
const settings = JSON.parse(localStorage.getItem("deviceSettings"));
let portGate = settings.portGate;
let portTimbangan = settings.portTimbangan;
let lastWeight = null;
let isWeightSaved = false;

async function loadVehicleInfo() {
  if (!finalPlate || finalPlate === "-") {
    console.error("Plat nomor tidak ditemukan!");
    return;
  }

  try {
    // Ambil detail kendaraan berdasarkan plat nomor dari backend
    const res = await fetch(
      `http://127.0.0.1:8000/get_vehicle_detail/${finalPlate}`
    );
    const data = await res.json();

    if (!res.ok || data.success === false) {
      console.warn("Data kendaraan tidak ditemukan:", data.message);
      return;
    }

    // Tampilkan data kendaraan di halaman
    document.getElementById("infoPlate").innerText = data.plate || "-";
    document.getElementById("infoCompany").innerText = data.company || "-";
    document.getElementById("infoGoods").innerText = data.goods || "-";
    document.getElementById("infoDriver").innerText = data.driver || "-";
    document.getElementById("infoLambung").innerText = data.lambung || "-";

    const now = new Date();
    document.getElementById("infoTimestamp2").innerText = now.toLocaleString(); // Waktu Timbang 2

    // Ambil berat pertama dan waktu timbang pertama
    const weightInfoRes = await fetch(
      `http://127.0.0.1:8000/get_first_weight_info/${finalPlate}`
    );
    const weightInfoData = await weightInfoRes.json();

    if (weightInfoData.success) {
      const weight1 = weightInfoData.weight1 || "-";
      document.getElementById("infoWeight1").innerText = `${weight1} kg`; // Menampilkan berat pertama dengan satuan kg
      document.getElementById("infoTimestamp1").innerText =
        weightInfoData.weight1_time.toLocaleString() || "-";
    } else {
      console.warn("Berat pertama tidak ditemukan:", weightInfoData.message);
    }
  } catch (err) {
    console.error("Gagal load info kendaraan:", err);
  }
}

async function sendGateA() {
  try {
    const res = await fetch("http://127.0.0.1:8000/send-gate-a", {
      method: "POST",
    });
    const data = await res.json();

    if (data.status === "success") {
      console.log("[GATE] Perintah A berhasil dikirim.");
    } else {
      console.error("[GATE] Gagal kirim perintah A:", data);
    }
  } catch (err) {
    console.error("[GATE] Error kirim perintah A:", err);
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
    console.log("[GATE] Sinyal F dikirim (Matikan merah depan)");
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
      console.log("[GATE] Perintah H berhasil dikirim.");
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

async function handleSensorStatus() {
  try {
    // Ambil status sensor dari backend
    const sensorRes = await fetch(
      `http://127.0.0.1:8000/read-sensor/${portGate}`
    );
    const sensorData = await sensorRes.json();
    const status = sensorData.status;

    console.log("[SENSOR] Status terkini:", status);

    // Cek jika status sensor adalah 1101
    if (status === "1101") {
      console.log(
        "[SENSOR] Status = 1101: Kendaraan terdeteksi, siap untuk keluar."
      );
      // Flag untuk 1101
    }

    // Cek jika status sensor adalah 1100
    if (status === "1100") {
      console.log("[SENSOR] Status = 1100: Kendaraan sedang keluar.");
      // Flag untuk 1100
    }

    // Cek jika status sensor adalah 1110
    if (status === "1110") {
      console.log(
        "[SENSOR] Status = 1110: Kendaraan siap untuk menutup gerbang."
      );

      // Flag untuk 1110, menunggu 3 detik sebelum menutup gerbang
      if (exitState === 0) {
        exitState = 1; // Menandakan kita sedang menunggu
        console.log("Menunggu selama 3 detik sebelum kirim command D.");
        await sendGateL();
        await sendGateG();
        await sendGateD(); // Kirim perintah D untuk menutup gerbang // Delay 3 detik sebelum mengirimkan perintah D
      }
      startWeighing();
    }

    // Fix for the status 1011 and 0011 conditions
    if (status === "1011") {
      console.log("[SENSOR] Status = 1011: Kendaraan sedang keluar.");
    }

    if (status === "0011") {
      console.log("[SENSOR] Status = 0011: Kendaraan hampir keluar.");
      await sendGateH();
      await sendGateG();
      await sendGateK();
      await sendGateA();
    }

    if (status === "0111") {
      console.log(
        "[SENSOR] Status = 0111: Kendaraan siap meninggalkan gerbang."
      );
      await sendGateB();
      window.location.href = "../detect/index.html";
    }
  } catch (error) {
    console.error("[ERROR] Gagal membaca status sensor:", error);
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

async function saveSecondWeight(plate, weight, timestamp) {
  try {
    const res = await fetch("http://127.0.0.1:8000/save-second-weight", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plate, weight, timestamp }),
    });
    const data = await res.json();
    id = data.id;
    console.log(id);

    if (res.ok) {
      console.log(
        "[DB] Berat kedua berhasil disimpan dan status diubah menjadi 'done':",
        data.message
      );
      await generateAndPrintTicket(id);
    } else {
      console.warn("[DB] Gagal simpan berat kedua:", data.message);
    }
  } catch (e) {
    console.error("[DB] Error saat simpan berat kedua:", e);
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
          const plate = localStorage.getItem("finalPlate");
          const timestamp = new Date().toISOString();
          await saveSecondWeight(plate, weight, timestamp);

          // Kirim command A setelah selesai penimbangan
          await sendGateA();
          await sendGateH();
          await sendGateK();
        }
      }
    } catch (err) {
      console.error("[WEIGHT] Gagal membaca:", err);
    }
  }, 1000);
}

function startSensorPolling() {
  sensorInterval = setInterval(handleSensorStatus, 100);
}

document.addEventListener("DOMContentLoaded", () => {
  loadVehicleInfo(); // Panggil fungsi untuk load informasi kendaraan ketika halaman dimuat
  startSensorPolling();
});

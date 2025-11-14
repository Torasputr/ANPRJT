document.addEventListener("DOMContentLoaded", async () => {
  try {
    const res = await fetch("http://127.0.0.1:8000/list_vehicles");
    const data = await res.json();
    const tbody = document.getElementById("vehicleTableBody");

    if (!Array.isArray(data) || data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Tidak ada kendaraan terdaftar.</td></tr>`;
      return;
    }

    data.forEach((v, i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
          <td>${i + 1}</td>
          <td>${v.plate}</td>
          <td>${v.company}</td>
          <td>${v.driver}</td>
          <td>${v.goods}</td>
          <td>${v.status}</td>
        `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error("Gagal memuat kendaraan:", err);
    const tbody = document.getElementById("vehicleTableBody");
    tbody.innerHTML = `<tr><td colspan="6" class="text-danger text-center">Gagal memuat data</td></tr>`;
  }
});

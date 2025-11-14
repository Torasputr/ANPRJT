document.addEventListener("DOMContentLoaded", async () => {
  try {
    const res = await fetch("http://127.0.0.1:8000/list_full_history");
    const data = await res.json();
    console.log(data);

    const tbody = document.querySelector("#historyTable tbody");

    const user = JSON.parse(localStorage.getItem("user"));
    const isSuperAdmin = user && user.role === "superadmin";

    if (!user) {
      alert("Silakan login terlebih dahulu.");
      window.location.href = "../login/index.html";
    }

    data.forEach((item, index) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td>${index + 1}</td>
        <td>${item.plate}</td>
        <td>${item.company}</td>
        <td>${item.goods}</td>
        <td>${item.driver}</td>
        <td>${item.status ?? "-"}</td>
        <td>${item.weight1 ?? "-"}</td>
        <td>${item.weight1_time ?? "-"}</td>
        <td>${item.weight2 ?? "-"}</td>
        <td>${item.weight2_time ?? "-"}</td>
        <td>${item.net_weight ?? "-"}</td>
        <td>${item.created_by ?? "-"}</td>
        <td>
          <button class="btn btn-sm btn-primary printBtn" data-id="${item.id}">
            🖨 Print
          </button>
        </td>
      `;
      tbody.appendChild(row);
    });

    if (isSuperAdmin) {
      document.querySelectorAll(".editBtn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.dataset.id;
          window.location.href = `./edit.html?id=${id}`;
        });
      });
    }

    $("#historyTable").DataTable({
      initComplete: function () {
        this.api()
          .columns([1, 2, 3, 4])
          .every(function () {
            const column = this;
            const select = $(
              '<select class="form-select form-select-sm mb-2"><option value="">All</option></select>'
            )
              .appendTo($(column.header()).empty())
              .on("change", function () {
                const val = $.fn.dataTable.util.escapeRegex($(this).val());
                column.search(val ? "^" + val + "$" : "", true, false).draw();
              });

            column
              .data()
              .unique()
              .sort()
              .each(function (d) {
                if (d)
                  select.append('<option value="' + d + '">' + d + "</option>");
              });
          });
      },
    });
  } catch (err) {
    console.error("Gagal ambil data:", err);
  }
});

document.addEventListener("click", async (e) => {
  if (e.target.classList.contains("printBtn")) {
    const id = e.target.dataset.id;
    try {
      const res = await fetch(
        `http://127.0.0.1:8000/generate_ticket_data/${id}`
      );
      const data = await res.json();
      console.log(data);
      if (window.electronAPI?.printTiket) {
        console.log("Saving data to local storage");
        // Simpan sementara ke localStorage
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

        // Panggil print dari Electron
        console.log("Printing");
        window.electronAPI.printTiket();
      } else {
        alert("Fitur cetak tidak tersedia.");
      }
    } catch (err) {
      console.error("Gagal generate data tiket:", err);
      alert("Gagal cetak tiket.");
    }
  }
});

document.getElementById("exportCSV").addEventListener("click", async () => {
  try {
    const profileRes = await fetch("http://127.0.0.1:8000/company-profile");
    const profile = await profileRes.json();

    const table = document.querySelector("#historyTable");

    // Prepare data array
    const dataArray = [];

    // Company header
    dataArray.push([profile.name ?? ""]);
    dataArray.push([profile.address_line1 ?? ""]);
    dataArray.push([profile.address_line2 ?? ""]);
    dataArray.push([profile.address_line3 ?? ""]);
    dataArray.push([]); // empty row

    // ✅ Hardcode header table
    const headers = [
      "No",
      "Plat Nomor",
      "Nama Perusahaan",
      "Nama Barang",
      "Nama Supir",
      "Status",
      "Berat 1",
      "Waktu Timbang 1", // ✅ tambahkan
      "Berat 2",
      "Waktu Timbang 2", // ✅ tambahkan
      "Netto",
    ];

    dataArray.push(headers);

    // ✅ Table data (skip Edit column)
    const rows = table.querySelectorAll("tbody tr");
    rows.forEach((row) => {
      const cols = Array.from(row.querySelectorAll("td"))
        .slice(0, 10) // ✅ hanya ambil 9 kolom pertama
        .map((td) => td.textContent.trim());
      dataArray.push(cols);
    });

    // Create workbook & worksheet
    const worksheet = XLSX.utils.aoa_to_sheet(dataArray);

    worksheet["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 9 } }, // Nama Perusahaan
      { s: { r: 1, c: 0 }, e: { r: 1, c: 9 } }, // Alamat 1
      { s: { r: 2, c: 0 }, e: { r: 2, c: 9 } }, // Alamat 2
      { s: { r: 3, c: 0 }, e: { r: 3, c: 9 } }, // Alamat 3
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Riwayat");

    // Export file
    const filename = `Riwayat Penimbangan - ${new Date().toLocaleDateString()}.xlsx`;
    XLSX.writeFile(workbook, filename);

    console.log("[EXPORT] XLSX berhasil dibuat.");
  } catch (err) {
    console.error("Gagal export XLSX:", err);
    alert("Gagal export XLSX. Pastikan backend Flask aktif.");
  }
});

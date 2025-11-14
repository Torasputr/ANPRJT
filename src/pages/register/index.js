document.addEventListener("DOMContentLoaded", () => {
  const user = JSON.parse(localStorage.getItem("user"));

  if (!user) {
    alert("Anda harus login terlebih dahulu.");
    window.location.href = "../login/index.html";
  }

  const plateInput = document.getElementById("plateInput");
  const lambungInput = document.getElementById("lambungInput");
  const companySelect = document.getElementById("companySelect");
  const companyInput = document.getElementById("companyInput");
  const driverInput = document.getElementById("driverInput");
  const goodsSelect = document.getElementById("goodsSelect");
  const goodsInput = document.getElementById("goodsInput");
  const goodsSerialInput = document.getElementById("goodsSerialInput");
  const goodsExtraInputs = document.getElementById("goodsExtraInputs");
  const form = document.getElementById("registerForm");
  const plateRegex = /^[A-Z]{1,2}\s?\d{1,4}\s?[A-Z]{2,3}$/;

  // Inisialisasi Choices.js
  const companyChoices = new Choices(companySelect, { searchEnabled: true });
  const goodsChoices = new Choices(goodsSelect, { searchEnabled: true });

  async function fetchOptions() {
    try {
      const [companiesRes, goodsRes] = await Promise.all([
        fetch("http://127.0.0.1:8000/companies"),
        fetch("http://127.0.0.1:8000/goods"),
      ]);
      const companies = await companiesRes.json();
      const goods = await goodsRes.json();

      companies.forEach((c) => {
        companyChoices.setChoices(
          [{ value: c.name, label: c.name }],
          "value",
          "label",
          false
        );
      });

      goods.forEach((g) => {
        goodsChoices.setChoices(
          [
            {
              value: g.name,
              label: `${g.name} (${g.serial || "No Serial"})`,
            },
          ],
          "value",
          "label",
          false
        );
      });
    } catch (err) {
      console.error("Gagal ambil data:", err);
    }
  }

  fetchOptions();

  const uploadForm = document.getElementById("uploadExcelForm");
  const excelFileInput = document.getElementById("excelFileInput");
  const uploadResult = document.getElementById("uploadResult");

  uploadForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const file = excelFileInput.files[0];
    if (!file || !file.name.endsWith(".xlsx")) {
      alert("Mohon pilih file Excel (.xlsx)");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("http://127.0.0.1:8000/upload-vehicles-excel", {
        method: "POST",
        body: formData,
      });

      const result = await res.json();
      if (result.success) {
        uploadResult.innerHTML = `<div class="alert alert-success">
        ✅ ${result.inserted} kendaraan berhasil diimport.<br/>
        ${
          result.failed.length > 0
            ? `❗ Gagal import ${
                result.failed.length
              } baris:<br/><ul class="mb-0">${result.failed
                .map((f) => `<li>Baris ${f[0]}: ${f[1]}</li>`)
                .join("")}</ul>`
            : ""
        }
      </div>`;
      } else {
        uploadResult.innerHTML = `<div class="alert alert-danger">Gagal: ${result.message}</div>`;
      }
    } catch (err) {
      console.error("Upload gagal:", err);
      uploadResult.innerHTML = `<div class="alert alert-danger">Terjadi kesalahan saat upload.</div>`;
    }
  });

  companySelect.addEventListener("change", () => {
    if (companySelect.value === "__other__") {
      companyInput.classList.remove("d-none");
      companyInput.required = true;
    } else {
      companyInput.classList.add("d-none");
      companyInput.required = false;
    }
  });

  goodsSelect.addEventListener("change", () => {
    if (goodsSelect.value === "__other__") {
      goodsExtraInputs.classList.remove("d-none");
      goodsInput.required = true;
      goodsSerialInput.required = true;
    } else {
      goodsExtraInputs.classList.add("d-none");
      goodsInput.required = false;
      goodsSerialInput.required = false;
    }
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const plateRaw = plateInput.value.trim().toUpperCase();
    const match = plateRaw
      .replace(/\s+/g, "")
      .match(/^([A-Z]{1,2})(\d{1,4})([A-Z]{2,3})$/);
    if (!match) {
      alert("Format plat nomor tidak valid. Contoh: B 1234 XYZ");
      return;
    }
    const plate = `${match[1]} ${match[2]} ${match[3]}`;
    const lambung = lambungInput.value.trim();
    const company =
      companySelect.value === "__other__"
        ? companyInput.value.trim()
        : companySelect.value;
    const driver = driverInput.value.trim();
    const goods =
      goodsSelect.value === "__other__"
        ? goodsInput.value.trim()
        : goodsSelect.value;
    const serial =
      goodsSelect.value === "__other__" ? goodsSerialInput.value.trim() : null;

    if (
      !company ||
      !driver ||
      !goods ||
      !lambung ||
      (goodsSelect.value === "__other__" && !serial)
    ) {
      alert("Mohon lengkapi semua field.");
      return;
    }

    try {
      const res = await fetch("http://127.0.0.1:8000/register-vehicle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plate,
          lambung,
          company,
          driver,
          goods,
          serial,
        }),
      });

      const data = await res.json();
      if (data.success) {
        alert("Registrasi berhasil!");
        window.location.href = "../detect/index.html";
      } else {
        alert(`Gagal menyimpan: ${data.message}`);
      }
    } catch (err) {
      console.error("Gagal simpan:", err);
    }
  });
});

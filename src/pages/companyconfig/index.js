document.addEventListener("DOMContentLoaded", () => {
  console.log("[Company Config] Page Loaded");

  const user = JSON.parse(localStorage.getItem("user"));

  if (!user || user.role !== "superadmin") {
    alert("Akses ditolak. Hanya Super Admin yang bisa membuka halaman ini.");
    window.location.href = "../login/index.html";
  }

  fetch("http://127.0.0.1:8000/company-profile")
    .then((res) => res.json())
    .then((data) => {
      document.getElementById("companyName").value = data.name ?? "";
      document.getElementById("address1").value = data.address_line1 ?? "";
      document.getElementById("address2").value = data.address_line2 ?? "";
      document.getElementById("address3").value = data.address_line3 ?? "";
    })
    .catch((err) => console.error("Gagal ambil company profile:", err));

  document
    .getElementById("companyForm")
    .addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById("companyName").value.trim(),
        address_line1: document.getElementById("address1").value.trim(),
        address_line2: document.getElementById("address2").value.trim(),
        address_line3: document.getElementById("address3").value.trim(),
      };

      try {
        const res = await fetch("http://127.0.0.1:8000/company-profile", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const result = await res.json();
        if (result.success) {
          alert("Konfigurasi perusahaan berhasil disimpan.");
        } else {
          alert(result.message ?? "Gagal menyimpan data.");
        }
      } catch (err) {
        console.error(err);
        alert("Terjadi error saat menyimpan data.");
      }
    });
});

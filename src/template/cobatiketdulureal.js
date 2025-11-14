document.addEventListener("DOMContentLoaded", () => {
  (async () => {
    console.log("Ambil data tiket");
    const tiket = JSON.parse(localStorage.getItem("tiketData")) || {};

    console.log("✅ tiketData:", tiket);

    let company = {
      name: "-",
      address_line1: "-",
      address_line2: "",
      address_line3: "",
    };
    try {
      const res = await fetch("http://127.0.0.1:8000/company-profile");
      company = await res.json();
    } catch (e) {
      console.warn("❗ Gagal ambil company profile:", e);
    }

    const user = JSON.parse(localStorage.getItem("user")) || {};

    document.getElementById("companyName").innerText = company.name || "-";
    document.getElementById("companyAddress").innerText =
      [company.address_line1, company.address_line2, company.address_line3]
        .filter(Boolean)
        .join(", ") || "-";

    document.getElementById("ticketNumber").innerText =
      tiket.ticketNumber ?? "-";
    document.getElementById("plate").innerText = tiket.plate ?? "-";
    document.getElementById("customerCompany").innerText = tiket.company ?? "-";
    document.getElementById("goods").innerText = tiket.goods ?? "-";
    document.getElementById("driver").innerText = tiket.driver ?? "-";
    document.getElementById("weight1").innerText = tiket.weight1 ?? "-";
    document.getElementById("weight2").innerText = tiket.weight2 ?? "-";
    document.getElementById("netto").innerText = tiket.netto ?? "-";
    document.getElementById("time1").innerText = tiket.weight1_time ?? "-";
    document.getElementById("time2").innerText =
      tiket.weight2_time ?? tiket.date ?? "-";
    document.getElementById("adminName").innerText =
      tiket.admin ?? user.username ?? "(Admin)";
    document.getElementById("driverName").innerText = tiket.driver ?? "(Supir)";
  })();
});

console.log("[COBATIKET] Inject mulai...");

document.addEventListener("DOMContentLoaded", () => {
  const tiket = JSON.parse(localStorage.getItem("tiketData")) || {};
  const company = {
    name: "PT INTERNASIONAL TEKNIK SOLUSINDO",
    address_line1: "Rukan Crown Blok B.1, Jl. Green Lake City Boulevard No.01",
    address_line2: "RT.005/RW.008, Petir",
    address_line3: "Kec. Cipondoh, Kota Tangerang, Banten 15147",
  };
  const user = JSON.parse(localStorage.getItem("user")) || {};

  document.getElementById("companyName").innerText = company.name;
  document.getElementById("companyAddress").innerText = [
    company.address_line1,
    company.address_line2,
    company.address_line3,
  ]
    .filter(Boolean)
    .join(", ");

  document.getElementById("ticket-number").innerText = "test";
  document.getElementById("plate").innerText = tiket.plate;
  document.getElementById("customerCompany").innerText = tiket.company;
  document.getElementById("goods").innerText = tiket.goods;
  document.getElementById("driver").innerText = tiket.driver;
  document.getElementById("weight1").innerText = tiket.weight1 + " kg";
  document.getElementById("weight2").innerText = tiket.weight2 + " kg";
  document.getElementById("netto").innerText =
    Math.abs(tiket.weight1 - tiket.weight2) + " kg";
  document.getElementById("time1").innerText = tiket.weight1_time;
  document.getElementById("time2").innerText = tiket.weight2_time;
  document.getElementById("adminName").innerText =
    tiket.admin ?? user.username ?? "(Admin)";
  document.getElementById("driverName").innerText = tiket.driver ?? "(Supir)";
});

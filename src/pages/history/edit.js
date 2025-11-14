document.addEventListener("DOMContentLoaded", async () => {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) {
    alert("ID tidak ditemukan.");
    window.location.href = "./index.html";
    return;
  }

  const plateInput = document.getElementById("plate");
  const companyInput = document.getElementById("company");
  const driverInput = document.getElementById("driver");
  const goodsSelect = document.getElementById("goodsSelect");
  const weight1Input = document.getElementById("weight1");
  const weight2Input = document.getElementById("weight2");
  const nettoInput = document.getElementById("netto");
  const timestampInput = document.getElementById("timestamp");

  // ✅ Load data riwayat
  try {
    const res = await fetch(`http://127.0.0.1:8000/get_weighing_by_id/${id}`);
    const data = await res.json();
    plateInput.value = data.plate || "-";
    companyInput.value = data.company || "-";
    driverInput.value = data.driver || "";
    weight1Input.value = data.weight1 ?? "-";
    weight2Input.value = data.weight2 ?? "-";
    nettoInput.value = data.net_weight ?? "-";
    timestampInput.value = data.timestamp || "-";

    // ✅ Load goods list
    const goodsRes = await fetch("http://127.0.0.1:8000/goods");
    const goodsData = await goodsRes.json();
    goodsData.forEach((item) => {
      const option = document.createElement("option");
      option.value = item.name;
      option.textContent = item.name;
      goodsSelect.appendChild(option);
    });

    // Tambah opsi tambah barang baru
    const newOption = document.createElement("option");
    newOption.value = "new";
    newOption.textContent = "+ Tambah Barang Baru";
    goodsSelect.appendChild(newOption);

    // ✅ Auto-select barang existing
    if (data.goods && data.goods !== "-") {
      goodsSelect.value = data.goods;
    }
  } catch (err) {
    console.error(err);
    alert("Gagal memuat data.");
    window.location.href = "./index.html";
  }

  // ✅ Show manual input if "new" selected
  goodsSelect.addEventListener("change", () => {
    document.getElementById("newGoodsInput").style.display =
      goodsSelect.value === "new" ? "block" : "none";
  });

  // ✅ Submit update
  document.getElementById("editForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const driver = driverInput.value.trim();
    const selectedGoods = goodsSelect.value;
    const newGoodsName = document.getElementById("newGoodsName").value.trim();
    const newGoodsSerial = document
      .getElementById("newGoodsSerial")
      .value.trim();

    let payload = { driver };

    if (selectedGoods === "new") {
      if (!newGoodsName || !newGoodsSerial) {
        alert("Nama & Serial barang baru wajib diisi!");
        return;
      }
      payload.new_goods_name = newGoodsName;
      payload.new_goods_serial = newGoodsSerial;
    } else {
      payload.goods = selectedGoods;
    }

    try {
      const res = await fetch(
        `http://127.0.0.1:8000/update_weighing_driver_goods/${id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const result = await res.json();
      if (result.success) {
        alert("✅ Data berhasil diupdate.");
        window.location.href = "./index.html";
      } else {
        alert(result.message || "❌ Gagal update data.");
      }
    } catch (err) {
      console.error(err);
      alert("❌ Terjadi error saat update.");
    }
  });
});

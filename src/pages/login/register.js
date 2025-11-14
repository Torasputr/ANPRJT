document.addEventListener("DOMContentLoaded", () => {
  // Cek login
  const user = JSON.parse(localStorage.getItem("user"));
  if (!user) {
    showModalWarning("Silakan login terlebih dahulu.", () => {
      window.location.href = "../login/index.html";
    });
    return;
  }

  if (user.role !== "superadmin") {
    showModalFailure(
      "Akses ditolak. Hanya Super Admin yang bisa mendaftarkan user.",
      () => {
        window.location.href = "../detect/index.html";
      }
    );
    return;
  }

  // Inject sidebar
  fetch("../../template/sidebar.html")
    .then((res) => res.text())
    .then((html) => {
      document.getElementById("sidebar-container").innerHTML = html;
    });

  const form = document.getElementById("registerUserForm");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();
    const role = document.getElementById("role").value;

    if (!username || !password || !role) {
      showModalWarning("Mohon lengkapi semua field!");
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/register-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, role }),
      });

      const data = await response.json();
      if (response.ok && data.success) {
        showModalSuccess("User berhasil didaftarkan!", () => {
          window.location.href = "../login/index.html";
        });
      } else {
        showModalFailure(data.message || "Gagal mendaftarkan user.");
      }
    } catch (err) {
      console.error("Error saat register user:", err);
      showModalFailure("Terjadi error saat mendaftarkan user.");
    }
  });
});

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

function showModalWarning(message, callback) {
  resetModalStyles();
  document.getElementById("customModalLabel").textContent = "Peringatan";
  document.getElementById("customModalMessage").textContent = message;
  document.querySelector(".modal-header").classList.add("bg-warning");
  document.getElementById("customModalOkBtn").classList.add("btn-warning");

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

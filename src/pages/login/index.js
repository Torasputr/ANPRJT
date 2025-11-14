document.addEventListener("DOMContentLoaded", () => {
  // Load sidebar
  fetch("../../template/sidebar.html")
    .then((res) => res.text())
    .then((html) => {
      document.getElementById("sidebar-container").innerHTML = html;
    });

  const form = document.getElementById("loginForm");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value.trim();

    if (!username || !password) {
      showModalWarning("Harap isi semua field!");
      return;
    }

    try {
      const response = await fetch("http://127.0.0.1:8000/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await response.json();

      if (data.success) {
        localStorage.setItem(
          "user",
          JSON.stringify({
            username: data.user.username,
            role: data.user.role,
            loginTime: Date.now(),
          })
        );

        showModalSuccess("Login berhasil!", () => {
          window.location.href = "../detect/index.html";
        });
      } else {
        showModalFailure(data.message || "Login gagal");
      }
    } catch (err) {
      console.error("Gagal login:", err);
      showModalWarning("Terjadi kesalahan saat login");
    }
  });
});

// Fungsi modal notifikasi
function showModalWarning(message, onOk = null) {
  const modal = new bootstrap.Modal(document.getElementById("customModal"));
  const messageBox = document.getElementById("customModalMessage");
  const okBtn = document.getElementById("customModalOkBtn");

  resetModalStyles();

  messageBox.textContent = message;
  okBtn.onclick = () => {
    modal.hide();
    if (typeof onOk === "function") onOk();
  };

  modal.show();
}

function showModalSuccess(message, callback) {
  const modal = new bootstrap.Modal(document.getElementById("customModal"));
  const modalEl = document.getElementById("customModal");
  const title = document.getElementById("customModalLabel");
  const body = document.getElementById("customModalMessage");
  const okBtn = document.getElementById("customModalOkBtn");

  resetModalStyles();

  title.textContent = "Sukses";
  body.textContent = message;

  modalEl.querySelector(".modal-header").classList.remove("bg-warning");
  modalEl.querySelector(".modal-header").classList.add("bg-success");

  okBtn.classList.remove("btn-warning");
  okBtn.classList.add("btn-success");

  okBtn.onclick = () => {
    modal.hide();
    if (callback) callback();
  };

  modal.show();
}

function showModalFailure(message) {
  const modal = new bootstrap.Modal(document.getElementById("customModal"));
  const modalEl = document.getElementById("customModal");
  const title = document.getElementById("customModalLabel");
  const body = document.getElementById("customModalMessage");
  const okBtn = document.getElementById("customModalOkBtn");

  resetModalStyles();

  title.textContent = "Gagal";
  body.textContent = message;

  modalEl
    .querySelector(".modal-header")
    .classList.remove("bg-warning", "bg-success");
  modalEl.querySelector(".modal-header").classList.add("bg-danger");

  okBtn.classList.remove("btn-warning", "btn-success");
  okBtn.classList.add("btn-danger");

  okBtn.onclick = () => modal.hide();

  modal.show();
}

function resetModalStyles() {
  const modalEl = document.getElementById("customModal");
  const header = modalEl.querySelector(".modal-header");
  const okBtn = document.getElementById("customModalOkBtn");

  header.classList.remove("bg-danger", "bg-warning", "bg-success");
  okBtn.classList.remove("btn-danger", "btn-warning", "btn-success");
}

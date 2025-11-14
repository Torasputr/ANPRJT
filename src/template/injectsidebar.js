document.addEventListener("DOMContentLoaded", () => {
  console.log("Inject sidebar + login check loaded ✅");

  fetch("../../template/sidebar.html")
    .then((res) => res.text())
    .then((html) => {
      document.getElementById("sidebar-container").innerHTML = html;

      // ✅ PASANG LISTENER TOMBOL CLOSE LANGSUNG SETELAH SIDEBAR DIBUAT
      const closeAppBtn = document.getElementById("closeAppBtn");
      if (closeAppBtn && window.electronAPI) {
        closeAppBtn.addEventListener("click", () => {
          console.log("Close Button Pressed");
          window.electronAPI.closeApp();
        });
      }

      // --- Sisa kode login check ---
      const user = JSON.parse(localStorage.getItem("user"));
      const userInfo = document.getElementById("userInfo");
      const logoutBtn = document.getElementById("logoutBtn");
      const loginBtn = document.getElementById("loginBtn");
      const registerUserBtn = document.getElementById("register-user");

      if (!user) {
        if (userInfo) userInfo.style.display = "none";
        if (logoutBtn) logoutBtn.style.display = "none";
        if (loginBtn) loginBtn.style.display = "block";
        if (registerUserBtn) registerUserBtn.style.display = "none";
      } else {
        if (userInfo) userInfo.style.display = "block";
        if (logoutBtn) logoutBtn.style.display = "block";
        if (loginBtn) loginBtn.style.display = "none";

        if (userInfo) {
          const minutes = Math.floor(
            (Date.now() - user.loginTime) / (1000 * 60)
          );
          userInfo.innerHTML = `
            <div><strong>${user.username}</strong> (${user.role})</div>
            <small>Login ${minutes} menit yg lalu</small>`;
        }
        if (user?.role === "superadmin") {
          const superadminArea = document.getElementById("superadminArea");
          if (superadminArea) {
            superadminArea.innerHTML = `
        <a href="../users/index.html" class="btn btn-sm btn-secondary mt-2 w-100">
          Users
        </a>
      `;
          }
        }

        if (user?.role !== "superadmin") {
          const navRegister = document.getElementById("navRegister");
          const navCompanyConfig = document.getElementById("navCompanyConfig");
          const navSettings = document.getElementById("navSettings");

          if (navRegister) navRegister.style.display = "none";
          if (navCompanyConfig) navCompanyConfig.style.display = "none";
          if (navSettings) navSettings.style.display = "none";
        }

        if (registerUserBtn) {
          if (user.role === "superadmin") {
            registerUserBtn.style.display = "block";
          } else {
            registerUserBtn.style.display = "none";
          }
          registerUserBtn.addEventListener("click", () => {
            window.location.href = "../login/register.html";
          });
        }
        if (logoutBtn) {
          logoutBtn.addEventListener("click", () => {
            localStorage.removeItem("user");
            window.location.href = "../login/index.html";
          });
        }
      }
    })
    .catch((err) => console.error("Gagal load sidebar:", err));
});

async function loadUsers() {
  try {
    const res = await fetch("http://127.0.0.1:8000/get-users");
    const data = await res.json();

    const tbody = document.getElementById("userTableBody");
    tbody.innerHTML = "";

    if (!Array.isArray(data) || data.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="3" class="text-center text-muted">Belum ada user</td></tr>';
      return;
    }

    data.forEach((user, index) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
              <td>${index + 1}</td>
              <td>${user.username}</td>
              <td>${user.role}</td>
            `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error("Gagal memuat user:", err);
    document.getElementById("userTableBody").innerHTML =
      '<tr><td colspan="3" class="text-center text-danger">Gagal memuat data</td></tr>';
  }
}

document.addEventListener("DOMContentLoaded", () => {
  loadUsers();
});

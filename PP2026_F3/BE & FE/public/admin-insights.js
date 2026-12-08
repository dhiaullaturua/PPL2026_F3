(() => {
  const page = document.body.dataset.adminPage;

  function readStoredObject(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "{}");
      if (value && typeof value === "object" && !Array.isArray(value))
        return value;
      console.error(`Expected ${key} in local storage to contain an object.`);
      return {};
    } catch (error) {
      console.error(`Could not read ${key} from local storage.`, error);
      return {};
    }
  }

  const API_BASE = window.__F3_API_BASE__ || "/api/v1";
  const EMPLOYEE_NAMES = {
    "01929b4a-5f10-7a22-9d44-3c8f1b2e7a90": [
      "Debay, S.T.",
      "Senior UI/UX Designer",
      "EMP-20220914",
    ],
    "01a1598a-6356-7933-8239-589944b35d30": [
      "Rina Maharani",
      "Junior Programmer",
      "SDM-2026-002",
    ],
    "01a1598a-7777-7933-8239-589944b35d31": [
      "Bagus Pratama",
      "IOT Technician",
      "SDM-2026-003",
    ],
  };

  function getAuthHeaders(extra = {}) {
    const token =
      window.__F3_TOKEN__ || localStorage.getItem("f3-auth-token") || "";
    return {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...extra,
    };
  }

  async function apiRequest(path, options = {}) {
    const response = await fetch(
      `${String(API_BASE).replace(/\/+$/, "")}${path}`,
      {
        ...options,
        headers: getAuthHeaders(options.headers || {}),
      },
    );
    const payload = await response.json().catch(() => null);
    if (!response.ok)
      throw new Error(
        payload?.message || `Permintaan gagal (${response.status})`,
      );
    return payload;
  }

  function writeStoredObject(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (error) {
      console.error(`Could not save ${key} to local storage.`, error);
      return false;
    }
  }

  if (page === "monitor") {
    const clock = document.getElementById("admin-live-clock");
    const refreshClock = () => {
      clock.textContent = `${new Intl.DateTimeFormat("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: "Asia/Jakarta",
      }).format(new Date())} WIB`;
    };
    refreshClock();
    window.setInterval(refreshClock, 1000);

    document.querySelectorAll("[data-quick-decision]").forEach((button) => {
      button.addEventListener("click", () => {
        const decisions = readStoredObject(
          "attendance-admin-monitor-decisions",
        );
        decisions["late-quick-001"] = button.dataset.quickDecision;
        if (!writeStoredObject("attendance-admin-monitor-decisions", decisions))
          return;
        document.querySelector(".admin-quick-review").innerHTML = `
                    <p class="admin-decision-notice">Pengajuan Bambang Triantoro ${button.dataset.quickDecision === "approved" ? "diberi toleransi" : "dicatat terlambat"}.</p>
                    <a href="?page=admin-keterlambatan">Lihat antrean verifikasi keterlambatan</a>
                `;
      });
    });

    async function syncMonitor() {
      try {
        const month = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Jakarta",
          year: "numeric",
          month: "2-digit",
        })
          .format(new Date())
          .slice(0, 7);
        const payload = await apiRequest(
          `/admin/overview?month=${encodeURIComponent(month)}`,
        );
        const data = payload?.data;
        if (!data) return;

        const metrics = document.querySelectorAll(
          ".admin-monitor-metrics article strong",
        );
        if (metrics[0])
          metrics[0].innerHTML = `${data.summary.employee_count} <span>orang</span>`;
        if (metrics[1])
          metrics[1].innerHTML = `${data.summary.present} <span>orang</span>`;
        if (metrics[2])
          metrics[2].innerHTML = `${data.summary.late} <span>orang</span>`;
        const compliance = document.querySelectorAll(
          ".admin-monitor-metrics article em",
        )[1];
        if (compliance) {
          const total =
            data.summary.present + data.summary.late + data.summary.absent;
          compliance.textContent = `${total ? ((data.summary.present / total) * 100).toFixed(1) : "0.0"}% Kepatuhan`;
        }

        const liveCapacity = document.querySelector(
          ".admin-live-shift > div:last-child strong",
        );
        if (liveCapacity) {
          const total =
            data.summary.present + data.summary.late + data.summary.absent;
          liveCapacity.textContent = `${total ? ((data.summary.present / total) * 100).toFixed(1) : "0.0"}%`;
        }

        const overtimeCard = document.querySelectorAll(
          ".admin-monitor-metrics article strong",
        )[3];
        if (overtimeCard)
          overtimeCard.innerHTML = `${new Set(data.overtime.map((item) => item.employee_id)).size} <span>orang</span>`;

        const recent = document.querySelector(".admin-recent-logs");
        if (recent) {
          recent.innerHTML =
            data.attendance
              .slice(0, 4)
              .map((row) => {
                const clockIn = String(row.clock_in || "").slice(11, 16);
                const late = row.status === "terlambat";
                const employeeId = String(row.employee_id || "");
                const profile = EMPLOYEE_NAMES[employeeId] || [
                  employeeId,
                  "Karyawan F-3",
                  "UUID v7",
                ];
                const initials = profile[0]
                  .split(/\s+/)
                  .map((part) => part[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                return `<article><span class="admin-face face-blue">${initials}</span><div><h3>${profile[0]}</h3><p>${profile[1]}</p><small>${row.scanner_location || "Lokasi belum dicatat"}</small></div><span><strong>${clockIn || "--:--"} WIB</strong><em class="admin-status-pill ${late ? "late" : "ontime"}">${late ? "Terlambat" : "Tepat Waktu"}</em></span></article>`;
              })
              .join("") ||
            '<p class="admin-empty">Belum ada log presensi pada bulan ini.</p>';
        }

        try {
          const correctionPayload = await apiRequest(
            "/attendance/corrections?status=pending",
          );
          const corrections = correctionPayload?.data || [];
          const quickReview = document.querySelector(".admin-quick-review");
          if (quickReview) {
            if (corrections.length === 0) {
              quickReview.innerHTML =
                '<div class="admin-list-title"><h2>● Tinjauan Cepat Keterlambatan</h2><span>Antrean kosong</span></div><p class="admin-decision-notice">Tidak ada koreksi keterlambatan menunggu keputusan.</p>';
            } else {
              const item = corrections[0];
              const profile = EMPLOYEE_NAMES[
                String(item.employee_id || "")
              ] || [
                String(item.employee_id || "Karyawan"),
                "Pengajuan koreksi presensi",
                "UUID v7",
              ];
              const initials = profile[0]
                .split(/\s+/)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              quickReview.innerHTML = `<div class="admin-list-title"><h2>● Tinjauan Cepat Keterlambatan</h2><span>Antrean 1/${corrections.length}</span></div><div class="admin-quick-person"><span class="admin-face face-warm">${initials}</span><div><h3>${profile[0]}</h3><p>${profile[1]}</p></div><strong>Menunggu</strong></div><blockquote>Alasan: "${String(item.late_reason || item.description || "-").replace(/[<>"]/g, "")}"</blockquote><div class="admin-lateness-actions"><a class="admin-late-reject" href="/admin/keterlambatan">Buka Verifikasi</a></div>`;
            }
          }
        } catch (error) {
          console.warn("Sinkronisasi quick review gagal:", error.message);
        }

        const syncText = document.querySelector(".admin-sync-card p");
        if (syncText) syncText.textContent = "Sinkronisasi diperbarui sekarang";
      } catch (error) {
        console.warn("Sinkronisasi monitor gagal:", error.message);
      }
    }

    document
      .getElementById("admin-sync-refresh")
      .addEventListener("click", async (event) => {
        const button = event.currentTarget;
        button.disabled = true;
        button.textContent = "✓";
        await syncMonitor();
        window.setTimeout(() => {
          button.disabled = false;
          button.textContent = "↻";
        }, 900);
      });

    syncMonitor();
  }

  if (page === "recap") {
    const search = document.getElementById("admin-employee-search");
    const cards = Array.from(document.querySelectorAll(".admin-employee-card"));
    const empty = document.getElementById("admin-employee-empty");
    const tabs = Array.from(document.querySelectorAll("[data-recap-period]"));
    const monthPicker = document.getElementById("admin-recap-month");

    function filterEmployees() {
      const query = search.value.trim().toLocaleLowerCase("id-ID");
      let visible = 0;
      cards.forEach((card) => {
        const matches = card.dataset.employeeName.includes(query);
        card.hidden = !matches;
        visible += Number(matches);
      });
      empty.hidden = visible > 0;
    }

    function updatePeriod() {
      const period = tabs.find((tab) => tab.classList.contains("active"))
        .dataset.recapPeriod;
      monthPicker.disabled = period !== "monthly";
      const titles = {
        weekly: "Rekap Pegawai · Mingguan",
        monthly: "Rekap Pegawai",
        yearly: "Rekap Pegawai · Tahunan",
      };
      document.querySelector(".admin-list-title h2").childNodes[0].textContent =
        `${titles[period]} `;
    }

    tabs.forEach((tab) =>
      tab.addEventListener("click", () => {
        tabs.forEach((item) => item.classList.toggle("active", item === tab));
        updatePeriod();
      }),
    );
    search.addEventListener("input", filterEmployees);
    monthPicker.addEventListener("change", () => syncRecap());

    async function syncRecap() {
      try {
        const payload = await apiRequest(
          `/admin/overview?month=${encodeURIComponent(monthPicker.value)}`,
        );
        const data = payload?.data;
        if (!data) return;

        const metrics = document.querySelectorAll(
          ".admin-recap-metrics article strong",
        );
        if (metrics[0])
          metrics[0].textContent = data.summary.employee_count
            ? `${Math.round((data.summary.present / Math.max(1, data.summary.present + data.summary.late + data.summary.absent)) * 100)}%`
            : "0%";
        if (metrics[1])
          metrics[1].textContent = `${Number(data.summary.overtime_hours || 0).toFixed(1)} Jam`;
        if (metrics[2]) metrics[2].textContent = `${data.summary.late} Insiden`;

        const list = document.getElementById("admin-employee-list");
        list.innerHTML = data.employees
          .map((employee) => {
            const present = Number(employee.present || 0);
            const late = Number(employee.late || 0);
            const absent = Number(employee.absent || 0);
            const percentage =
              present + late + absent
                ? ((present / (present + late + absent)) * 100).toFixed(1)
                : "0.0";
            const name = employee.employee_id;
            const profile = EMPLOYEE_NAMES[name] || [
              name,
              "Employee F-3",
              "UUID v7",
            ];
            const initials = profile[0]
              .split(/\s+/)
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();

            return `<article class="admin-employee-card" data-employee-name="${`${profile[0]} ${profile[1]} ${profile[2]}`.toLowerCase()}">
                        <div class="admin-employee-heading"><span class="admin-face face-warm">${initials}</span><div><h3>${profile[0]}</h3><p>${profile[1]} • ${profile[2]}</p></div></div>
                        <div class="admin-employee-metrics"><span>Hadir<strong>${present} Hari</strong></span><span>Terlambat<strong>${late} Hari</strong></span><span>Lembur<strong>${Number(employee.overtime_hours || 0).toFixed(1)} Jam</strong></span><span>Persentase<strong class="admin-text-green">${percentage}%</strong></span></div>
                    </article>`;
          })
          .join("");

        document.querySelector(".admin-employee-count").textContent =
          `${data.employees.length} Karyawan`;
        cards.splice(
          0,
          cards.length,
          ...Array.from(list.querySelectorAll(".admin-employee-card")),
        );
        filterEmployees();
      } catch (error) {
        console.warn("Sinkronisasi rekap admin gagal:", error.message);
      }
    }
    updatePeriod();
    syncRecap();
  }

  if (page === "lateness") {
    const cards = [];
    const filters = Array.from(
      document.querySelectorAll("[data-reason-filter]"),
    );
    const empty = document.getElementById("admin-late-empty");
    const list = document.querySelector(".admin-lateness-list");

    function renderCards(filter = "all") {
      let visibleCount = 0;
      cards.forEach((card) => {
        const visible = filter === "all" || card.dataset.reason === filter;
        card.hidden = !visible;
        visibleCount += Number(visible);
      });
      empty.hidden = visibleCount > 0;
      document.getElementById("admin-late-pending-count").textContent =
        String(visibleCount);
    }

    async function syncCorrections() {
      try {
        const payload = await apiRequest(
          "/attendance/corrections?status=pending",
        );
        const corrections = payload?.data || [];
        list.innerHTML = corrections
          .map((item) => {
            const reasonText = String(
              item.late_reason || item.description || "",
            ).toLowerCase();
            const reason = reasonText.includes("kendaraan")
              ? "vehicle"
              : reasonText.includes("macet") || reasonText.includes("kemacetan")
                ? "traffic"
                : "other";

            const profile = EMPLOYEE_NAMES[String(item.employee_id || "")] || [
              String(item.employee_id || "Karyawan"),
              "Pengajuan koreksi presensi",
              "UUID v7",
            ];
            const initials = profile[0]
              .split(/\s+/)
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();
            return `<article class="admin-lateness-card" data-reason="${reason}" data-correction-id="${item.id}">
                        <div class="admin-lateness-person"><span class="admin-face face-warm">${initials}</span><div><h3>${profile[0]}</h3><p>${profile[1]}</p></div><strong class="admin-delay">◴ Menunggu</strong></div>
                        <div class="admin-reason-meta"><span>▣ Tanggal: ${String(item.correction_date || "").slice(0, 10)}</span><strong>▦ Status: ${String(item.requested_status || "")}</strong><p><b>${reason === "traffic" ? "Macet Lalu Lintas" : reason === "vehicle" ? "Kendala Kendaraan" : "Lainnya"}</b></p></div>
                        <small class="admin-reason-label">ALASAN KARYAWAN:</small><blockquote>"${String(item.late_reason || item.description || "-").replace(/[<>"]/g, "")}"</blockquote>
                        <div class="admin-lateness-actions"><button class="admin-late-reject" type="button">× Catat Terlambat</button><button class="admin-late-accept" type="button">✓ Beri Toleransi</button></div>
                    </article>`;
          })
          .join("");

        cards.splice(
          0,
          cards.length,
          ...Array.from(list.querySelectorAll(".admin-lateness-card")),
        );
        const countAll = corrections.length;
        const countTraffic = cards.filter(
          (card) => card.dataset.reason === "traffic",
        ).length;
        const countVehicle = cards.filter(
          (card) => card.dataset.reason === "vehicle",
        ).length;
        const countOther = cards.filter(
          (card) => card.dataset.reason === "other",
        ).length;
        document.getElementById("admin-late-count-all").textContent =
          String(countAll);
        document.getElementById("admin-late-count-traffic").textContent =
          String(countTraffic);
        document.getElementById("admin-late-count-vehicle").textContent =
          String(countVehicle);
        document.getElementById("admin-late-count-other").textContent =
          String(countOther);
        bindCards();
        renderCards(
          filters.find((button) => button.classList.contains("active"))?.dataset
            .reasonFilter || "all",
        );
      } catch (error) {
        console.warn(
          "Sinkronisasi koreksi keterlambatan gagal:",
          error.message,
        );
      }
    }

    function bindCards() {
      cards.forEach((card) => {
        card
          .querySelector(".admin-late-reject")
          .addEventListener("click", () => decide(card, "rejected"));
        card
          .querySelector(".admin-late-accept")
          .addEventListener("click", () => decide(card, "approved"));
      });
    }

    async function decide(card, decision) {
      try {
        await apiRequest(
          `/attendance/corrections/${card.dataset.correctionId}/status`,
          {
            method: "PATCH",
            body: JSON.stringify({
              status: decision,
              reviewed_by: "Staf Admin",
              ...(decision === "rejected"
                ? { rejection_reason: "Ditolak setelah verifikasi admin" }
                : {}),
            }),
          },
        );
        card.hidden = true;
        cards.splice(cards.indexOf(card), 1);
        const approved = document.getElementById("admin-late-approved-count");
        const processed = document.getElementById("admin-late-sync-count");
        if (approved)
          approved.textContent = String(
            Number(approved.textContent) + (decision === "approved" ? 1 : 0),
          );
        if (processed)
          processed.textContent = String(Number(processed.textContent) + 1);
        await syncCorrections();
      } catch (error) {
        window.alert(error.message);
      }
    }

    filters.forEach((button) => {
      button.addEventListener("click", () => {
        filters.forEach((item) =>
          item.classList.toggle("active", item === button),
        );
        renderCards(button.dataset.reasonFilter);
      });
    });

    syncCorrections();
  }

  if (page === "logs") {
    const dateLabel = document.querySelector(".admin-log-toolbar > span");
    const search = document.getElementById("admin-log-search");
    const cards = Array.from(document.querySelectorAll(".admin-log-card"));
    const filters = Array.from(document.querySelectorAll("[data-log-filter]"));
    const empty = document.getElementById("admin-log-empty");
    let activeFilter = "all";
    let loadedCount = cards.length;
    dateLabel.textContent = `◷ Hari ini, ${new Intl.DateTimeFormat("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Jakarta",
    }).format(new Date())} • ${new Intl.DateTimeFormat("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }).format(new Date())} WIB`;

    function filterLogs() {
      const query = search.value.trim().toLocaleLowerCase("id-ID");
      let visible = 0;
      cards.forEach((card) => {
        const matches =
          card.dataset.name.includes(query) &&
          (activeFilter === "all" || card.dataset.logStatus === activeFilter);
        card.hidden = !matches;
        visible += Number(matches);
      });
      empty.hidden = visible > 0;
      document.getElementById("admin-log-visible").textContent =
        String(visible);
    }

    search.addEventListener("input", filterLogs);
    filters.forEach((button) => {
      button.addEventListener("click", () => {
        activeFilter = button.dataset.logFilter;
        filters.forEach((item) =>
          item.classList.toggle("active", item === button),
        );
        filterLogs();
      });
    });
    document
      .getElementById("admin-log-more")
      .addEventListener("click", (event) => {
        event.currentTarget.textContent = `Data demo hanya menyediakan ${loadedCount} log terbaru.`;
        event.currentTarget.disabled = true;
      });
    async function syncLogs() {
      try {
        const month = new Intl.DateTimeFormat("en-CA", {
          timeZone: "Asia/Jakarta",
          year: "numeric",
          month: "2-digit",
        })
          .format(new Date())
          .slice(0, 7);
        const payload = await apiRequest(
          `/admin/overview?month=${encodeURIComponent(month)}`,
        );
        const attendance = payload?.data?.attendance || [];
        const list = document.getElementById("admin-log-list");

        list.innerHTML = attendance
          .map((row) => {
            const dateKey = String(row.attendance_date || "").slice(0, 10);
            const clockIn = String(row.clock_in || "").slice(11, 19);
            const status = row.status === "terlambat" ? "late" : "ontime";
            const statusLabel =
              row.status === "terlambat" ? "Terlambat" : "Tepat Waktu";
            const employeeId = String(row.employee_id || "");
            const profile = EMPLOYEE_NAMES[employeeId] || [
              employeeId,
              "Karyawan F-3",
              "UUID v7",
            ];
            const initials = profile[0]
              .split(/\s+/)
              .map((part) => part[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();

            return `<article class="admin-log-card" data-name="${`${profile[0]} ${profile[1]} ${profile[2]}`.toLowerCase()}" data-log-status="${status}">
                        <div class="admin-log-person"><span class="admin-face face-blue">${initials}</span><div><h3>${profile[0]}<small>${dateKey}</small></h3><p>${profile[1]} • ${profile[2]}</p></div><span class="admin-status-pill ${status}">${status === "late" ? "⚠" : "✓"} ${statusLabel}</span></div>
                        <div class="admin-log-details"><span><small>Waktu Scan</small><strong>${clockIn || "--:--:--"} <i>WIB</i></strong></span><span><small>Status</small><strong>${statusLabel}</strong></span></div>
                        <footer>${row.scanner_location || "Lokasi scanner belum dicatat"}</footer>
                    </article>`;
          })
          .join("");

        cards.splice(
          0,
          cards.length,
          ...Array.from(list.querySelectorAll(".admin-log-card")),
        );
        loadedCount = cards.length;
        document.querySelector(".admin-log-count").innerHTML =
          `● Menampilkan <strong id="admin-log-visible">${cards.length}</strong> dari ${cards.length} catatan kedatangan`;
        filterLogs();
      } catch (error) {
        console.warn("Sinkronisasi log admin gagal:", error.message);
      }
    }

    document
      .getElementById("admin-log-refresh")
      .addEventListener("click", async (event) => {
        event.currentTarget.textContent = "✓";
        await syncLogs();
        window.setTimeout(() => {
          event.currentTarget.textContent = "↻";
        }, 900);
      });
    syncLogs();
    filterLogs();
  }

  const modal = document.getElementById("admin-export-modal");
  if (!modal) return;

  const closeButton = modal.querySelector(".admin-modal-close");
  const dateSummary = document.getElementById("admin-export-dates");
  const customDates = document.getElementById("admin-custom-dates");
  const periodButtons = Array.from(
    modal.querySelectorAll("[data-export-period]"),
  );
  const componentChecks = Array.from(
    modal.querySelectorAll("[data-export-component]"),
  );
  const toggleAll = document.getElementById("admin-export-toggle-all");
  const submit = document.getElementById("admin-export-submit");
  let focusBeforeOpen;

  function openModal() {
    focusBeforeOpen = document.activeElement;
    modal.hidden = false;
    closeButton.focus();
  }

  function closeModal() {
    modal.hidden = true;
    if (focusBeforeOpen instanceof HTMLElement) focusBeforeOpen.focus();
  }

  document.querySelectorAll("[data-open-export]").forEach((button) => {
    button.addEventListener("click", openModal);
  });
  closeButton.addEventListener("click", closeModal);
  modal.addEventListener("click", (event) => {
    if (event.target === modal) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !modal.hidden) closeModal();
  });

  function setPeriod(period) {
    periodButtons.forEach((button) =>
      button.classList.toggle("active", button.dataset.exportPeriod === period),
    );
    customDates.hidden = period !== "custom";
    if (period === "custom") {
      dateSummary.textContent = "Pilih rentang tanggal kustom";
      updateSubmitState();
      return;
    }
    const date = new Date();
    if (period === "previous") date.setMonth(date.getMonth() - 1);
    const firstDay = new Date(date.getFullYear(), date.getMonth(), 1);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0);
    const formatter = new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    const workDays = Array.from({ length: lastDay.getDate() }, (_, index) => {
      const weekday = new Date(
        date.getFullYear(),
        date.getMonth(),
        index + 1,
      ).getDay();
      const day = new Date(date.getFullYear(), date.getMonth(), index + 1);
      return weekday !== 0 && weekday !== 6 && !isFixedPublicHoliday(day);
    }).filter(Boolean).length;
    dateSummary.innerHTML = `${formatter.format(firstDay)} - ${formatter.format(lastDay)} <span>${workDays} Hari Kerja</span>`;
    updateFilename(firstDay);
    updateSubmitState();
  }

  function updateFilename(date) {
    const month = new Intl.DateTimeFormat("id-ID", { month: "long" }).format(
      date,
    );
    document.getElementById("admin-export-filename").textContent =
      `Rekap_Presensi_${month}_${date.getFullYear()}.pdf`;
  }

  function updateCustomRange() {
    const startValue = document.getElementById("admin-export-start").value;
    const endValue = document.getElementById("admin-export-end").value;
    const startInput = document.getElementById("admin-export-start");
    const endInput = document.getElementById("admin-export-end");
    endInput.min = startValue;
    startInput.max = endValue;
    if (!startValue || !endValue || startValue > endValue) {
      dateSummary.textContent = "Pilih rentang tanggal yang valid";
      updateSubmitState();
      return;
    }
    const formatter = new Intl.DateTimeFormat("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    const start = new Date(`${startValue}T00:00:00Z`);
    const end = new Date(`${endValue}T00:00:00Z`);
    const days = Array.from(
      { length: Math.floor((end - start) / 86400000) + 1 },
      (_, index) => {
        const date = new Date(start.getTime() + index * 86400000);
        const weekday = date.getUTCDay();
        return weekday !== 0 && weekday !== 6 && !isFixedPublicHoliday(date);
      },
    ).filter(Boolean).length;
    dateSummary.innerHTML = `${formatter.format(start)} - ${formatter.format(end)} <span>${days} Hari Kerja</span>`;
    updateFilename(start);
    updateSubmitState();
  }

  function updateSubmitState() {
    const mandatoryIncluded = componentChecks[0].checked;
    const period = periodButtons.find((button) =>
      button.classList.contains("active"),
    ).dataset.exportPeriod;
    const validCustomRange =
      period !== "custom" ||
      (document.getElementById("admin-export-start").value &&
        document.getElementById("admin-export-end").value &&
        document.getElementById("admin-export-start").value <=
          document.getElementById("admin-export-end").value);
    submit.disabled = !mandatoryIncluded || !validCustomRange;
  }

  function isFixedPublicHoliday(date) {
    const fixedHolidays = new Set([
      "01-01",
      "05-01",
      "06-01",
      "08-17",
      "12-25",
    ]);
    const monthDay = `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    return fixedHolidays.has(monthDay);
  }

  periodButtons.forEach((button) =>
    button.addEventListener("click", () =>
      setPeriod(button.dataset.exportPeriod),
    ),
  );
  componentChecks.forEach((checkbox) =>
    checkbox.addEventListener("change", updateSubmitState),
  );
  document
    .getElementById("admin-export-start")
    .addEventListener("change", updateCustomRange);
  document
    .getElementById("admin-export-end")
    .addEventListener("change", updateCustomRange);
  toggleAll.addEventListener("click", () => {
    const shouldCheck = componentChecks.some((checkbox) => !checkbox.checked);
    componentChecks.forEach((checkbox, index) => {
      if (index > 0) checkbox.checked = shouldCheck;
    });
    toggleAll.textContent = shouldCheck ? "Hapus Pilihan" : "Pilih Semua";
    updateSubmitState();
  });
  submit.addEventListener("click", () => {
    window.addEventListener("afterprint", closeModal, { once: true });
    window.print();
  });
  setPeriod("current");
})();

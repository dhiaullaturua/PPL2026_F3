(async () => {
  const holidayStorageKey = "attendance-admin-holidays";
  const scheduleStorageKey = "attendance-admin-work-schedule";
  const overtimeStorageKey = "attendance-admin-overtime-status";
  const lateStorageKey = "attendance-late-requests";
  const overtimeRequestStorageKey = "attendance-overtime-requests";
  const page = document.body.dataset.adminPage;
  const API_BASE = window.__F3_API_BASE__
    ? String(window.__F3_API_BASE__).replace(/\/+$/, "")
    : "/api/v1";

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
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: getAuthHeaders(options.headers || {}),
    });
    let payload = null;
    try {
      payload = await response.json();
    } catch (_) {}
    if (!response.ok)
      throw new Error(
        payload?.message || `Permintaan gagal (${response.status})`,
      );
    return payload;
  }

  function readStoredArray(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || "[]");
      if (Array.isArray(value)) return value;
      console.error(`Expected ${key} in local storage to contain an array.`);
      return [];
    } catch (error) {
      console.error(`Could not read ${key} from local storage.`, error);
      return [];
    }
  }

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

  function escapeHtml(value) {
    return String(value).replace(
      /[&<>"']/g,
      (character) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[character],
    );
  }

  async function renderSubmittedOvertimeRequests() {
    if (page !== "overtime") return;
    const list = document.getElementById("admin-overtime-list");
    if (!list) return;
    const savedRequests = readStoredArray(overtimeRequestStorageKey);
    let apiRequests = [];
    try {
      const payload = await apiRequest("/overtime");
      apiRequests = Array.from(payload?.data || []).map((item) => ({
        id: `api-overtime-${item.id}`,
        employee: item.employee_id || "Karyawan",
        role: "Karyawan",
        reason: item.reason || "Pengajuan Lembur",
        date: String(item.overtime_date || "").slice(0, 10),
        day: String(item.overtime_date || "").slice(0, 10),
        start: String(item.start_time || "17:00").slice(0, 5),
        end: String(item.end_time || "").slice(0, 5),
        duration: String(Number(item.duration_hours || 0).toFixed(1)),
        status: item.status || "pending",
        supervisor: item.approved_by || "Menunggu verifikasi atasan",
      }));
    } catch (error) {
      console.warn("Sinkronisasi lembur API tidak tersedia:", error.message);
    }
    const sourceRequests = apiRequests.length > 0 ? apiRequests : savedRequests;
    const dynamicCards = sourceRequests
      .filter(
        (request) =>
          request &&
          request.status &&
          request.date &&
          request.start &&
          request.end,
      )
      .map(
        (request) => `
                <article class="admin-overtime-card" data-request-id="${escapeHtml(request.id || `overtime-${Date.now()}`)}" data-status="${escapeHtml(request.status || "pending")}">
                    <div class="admin-card-heading">
                        <input class="admin-card-check" type="checkbox" aria-label="Pilih pengajuan ${escapeHtml(request.employee || "Karyawan")}">
                        <span class="admin-person-photo" aria-hidden="true">${escapeHtml(
                          (request.employee || "KR")
                            .split(" ")
                            .map((part) => part[0])
                            .slice(0, 2)
                            .join("")
                            .toUpperCase(),
                        )}</span>
                        <div class="admin-person-name">${escapeHtml(request.employee || "Karyawan")}<span class="admin-person-role">${escapeHtml(request.role || "Karyawan")}</span><span class="admin-overtime-type">◷ SPL Lembur · ${escapeHtml(request.reason || "Pengajuan Lembur")}</span></div>
                    </div>
                    <div class="admin-job-details">
                        <div class="admin-job-date"><span>▣ ${escapeHtml(request.day || request.date)}</span><span class="admin-hours">${escapeHtml(request.duration || "0.0")} Jam</span></div>
                        <div class="admin-job-time"><span>◷ ${escapeHtml(request.start)} - ${escapeHtml(request.end)} WIB　(${escapeHtml(request.rate || "Kompensasi sesuai kebijakan")})</span></div>
                        <p class="admin-task">Tugas: “${escapeHtml(request.reason || "Pengajuan lembur dari karyawan")}”</p>
                    </div>
                    <div class="admin-supervisor"><span>Supervisor: <strong>${escapeHtml(request.supervisor || "Menunggu verifikasi atasan")}</strong></span><span class="admin-verified">◉ ${escapeHtml(request.status === "approved" ? "Disetujui" : request.status === "rejected" ? "Ditolak" : "Menunggu Persetujuan")}</span></div>
                    <div class="admin-card-actions">
                        <button class="admin-reject-button" type="button">Tolak Lembur</button>
                        <button class="admin-approve-button" type="button">✓ Setujui Lembur</button>
                    </div>
                </article>
            `,
      )
      .join("");

    list.innerHTML = dynamicCards;
  }

  function renderSubmittedLateReasons() {
    if (page !== "lateness") return;
    const list = document.querySelector(".admin-lateness-list");
    if (!list) return;
    const submitted = readStoredArray(lateStorageKey);
    const dynamicCards = submitted
      .filter((entry) => entry && entry.reason && entry.dateKey)
      .map(
        (entry) => `
                <article class="admin-lateness-card" data-reason="other" data-decision-id="${escapeHtml(entry.id || `late-${Date.now()}`)}">
                    <div class="admin-lateness-person"><span class="admin-face face-warm">${escapeHtml(
                      (entry.employee || "KR")
                        .split(" ")
                        .map((part) => part[0])
                        .slice(0, 2)
                        .join("")
                        .toUpperCase(),
                    )}</span><div><h3>${escapeHtml(entry.employee || "Karyawan")}</h3><p>${escapeHtml(entry.role || "Karyawan")}</p></div><strong class="admin-delay">◴ +${escapeHtml(entry.delayMinutes || 18)} Menit</strong></div>
                    <div class="admin-reason-meta"><span>▣ Jadwal: 08:30 WIB</span><strong>▦ Presensi: ${escapeHtml(entry.dateKey.replace(/-/g, "/"))} WIB</strong><p><b>Alasan Dari Karyawan</b>　 Via Pengajuan Presensi</p></div>
                    <small class="admin-reason-label">ALASAN KARYAWAN:</small><blockquote>"${escapeHtml(entry.reason)}"</blockquote>
                    <div class="admin-lateness-actions"><button class="admin-late-reject" type="button">× Catat Terlambat</button><button class="admin-late-accept" type="button">✓ Beri Toleransi</button></div>
                </article>
            `,
      )
      .join("");

    if (dynamicCards) {
      list.insertAdjacentHTML("beforeend", dynamicCards);
    }
  }

  if (page === "overtime") {
    const tabs = Array.from(document.querySelectorAll(".admin-tab"));
    let cards = Array.from(document.querySelectorAll(".admin-overtime-card"));
    const selectAll = document.getElementById("admin-select-all");
    const selectedCount = document.getElementById("admin-selected-count");
    const approveSelected = document.getElementById("admin-approve-selected");
    const emptyMessage = document.getElementById("admin-overtime-empty");
    const notice = document.getElementById("admin-overtime-notice");
    const validStatuses = new Set(["pending", "approved", "rejected"]);
    const statusOverrides = new Map();
    Object.entries(readStoredObject(overtimeStorageKey)).forEach(
      ([requestId, status]) => {
        if (typeof requestId === "string" && validStatuses.has(status)) {
          statusOverrides.set(requestId, status);
        } else {
          console.error(`Ignoring invalid status override for ${requestId}.`);
        }
      },
    );
    let activeStatus = "pending";

    function statusFor(card) {
      return statusOverrides.get(card.dataset.requestId) || card.dataset.status;
    }

    function updateCounts() {
      const totals = { pending: 0, approved: 0, rejected: 0 };
      cards.forEach((card) => {
        const currentStatus = statusFor(card);
        if (Object.hasOwn(totals, currentStatus)) {
          totals[currentStatus] += 1;
        }
      });

      tabs.forEach((tab) => {
        tab.querySelector(".admin-tab-count").textContent = String(
          totals[tab.dataset.status],
        );
      });
    }

    function saveStatuses() {
      localStorage.setItem(
        overtimeStorageKey,
        JSON.stringify(Object.fromEntries(statusOverrides)),
      );
      updateCounts();
    }

    function updateSelection() {
      const visibleCards = cards.filter(
        (card) => statusFor(card) === activeStatus,
      );
      const selectedCards = visibleCards.filter(
        (card) => card.querySelector(".admin-card-check").checked,
      );
      selectedCount.textContent = `${selectedCards.length} dipilih`;
      selectAll.checked =
        visibleCards.length > 0 && selectedCards.length === visibleCards.length;
      selectAll.indeterminate =
        selectedCards.length > 0 && selectedCards.length < visibleCards.length;
      approveSelected.disabled = selectedCards.length === 0;
    }

    function renderCards() {
      let visibleCount = 0;
      cards.forEach((card) => {
        const visible = statusFor(card) === activeStatus;
        card.hidden = !visible;
        card.querySelector(".admin-card-check").checked = false;
        visibleCount += Number(visible);
      });
      emptyMessage.hidden = visibleCount > 0;
      selectAll.checked = false;
      selectAll.indeterminate = false;
      updateSelection();
      updateCounts();
    }

    async function setSelectedStatus(nextStatus) {
      const chosen = cards.filter(
        (card) =>
          statusFor(card) === activeStatus &&
          card.querySelector(".admin-card-check")?.checked,
      );
      approveSelected.disabled = true;

      for (const card of chosen) {
        const requestId = card.dataset.requestId;
        if (requestId?.startsWith("api-overtime-")) {
          try {
            await apiRequest(
              `/overtime/${requestId.replace("api-overtime-", "")}/status`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  status: nextStatus,
                  approved_by: "Staf Admin",
                  ...(nextStatus === "rejected"
                    ? { rejection_reason: "Ditolak melalui persetujuan massal" }
                    : {}),
                }),
              },
            );
          } catch (error) {
            notice.textContent = error.message;
            approveSelected.disabled = false;
            return;
          }
        }
        statusOverrides.set(requestId, nextStatus);
      }

      saveStatuses();
      renderCards();
      approveSelected.disabled = false;
      notice.textContent = `${chosen.length} pengajuan ${nextStatus === "approved" ? "disetujui" : "ditolak"}.`;
    }

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        activeStatus = tab.dataset.status;
        tabs.forEach((item) => item.classList.toggle("active", item === tab));
        renderCards();
      });
    });

    selectAll.addEventListener("change", () => {
      cards.forEach((card) => {
        if (statusFor(card) === activeStatus) {
          card.querySelector(".admin-card-check").checked = selectAll.checked;
        }
      });
      updateSelection();
    });

    cards.forEach((card) => {
      card
        .querySelector(".admin-card-check")
        .addEventListener("change", updateSelection);
      card
        .querySelector(".admin-approve-button")
        .addEventListener("click", async () => {
          const requestId = card.dataset.requestId;
          if (requestId?.startsWith("api-overtime-")) {
            try {
              await apiRequest(
                `/overtime/${requestId.replace("api-overtime-", "")}/status`,
                {
                  method: "PATCH",
                  body: JSON.stringify({
                    status: "approved",
                    approved_by: "Staf Admin",
                  }),
                },
              );
            } catch (error) {
              notice.textContent = error.message;
              return;
            }
          }
          statusOverrides.set(requestId, "approved");
          saveStatuses();
          renderCards();
        });
      card
        .querySelector(".admin-reject-button")
        .addEventListener("click", async () => {
          const requestId = card.dataset.requestId;
          if (requestId?.startsWith("api-overtime-")) {
            const rejectionReason = window.prompt("Alasan penolakan lembur:");
            if (!rejectionReason?.trim()) return;
            try {
              await apiRequest(
                `/overtime/${requestId.replace("api-overtime-", "")}/status`,
                {
                  method: "PATCH",
                  body: JSON.stringify({
                    status: "rejected",
                    approved_by: "Staf Admin",
                    rejection_reason: rejectionReason.trim(),
                  }),
                },
              );
            } catch (error) {
              notice.textContent = error.message;
              return;
            }
          }
          statusOverrides.set(requestId, "rejected");
          saveStatuses();
          renderCards();
        });
    });

    approveSelected.addEventListener("click", () =>
      setSelectedStatus("approved"),
    );
    await renderSubmittedOvertimeRequests();
    cards = Array.from(document.querySelectorAll(".admin-overtime-card"));
    cards.forEach((card) => {
      card
        .querySelector(".admin-card-check")
        ?.addEventListener("change", updateSelection);
      card
        .querySelector(".admin-approve-button")
        ?.addEventListener("click", async () => {
          const requestId = card.dataset.requestId;
          if (requestId?.startsWith("api-overtime-")) {
            try {
              await apiRequest(
                `/overtime/${requestId.replace("api-overtime-", "")}/status`,
                {
                  method: "PATCH",
                  body: JSON.stringify({
                    status: "approved",
                    approved_by: "Staf Admin",
                  }),
                },
              );
            } catch (error) {
              notice.textContent = error.message;
              return;
            }
          }
          statusOverrides.set(requestId, "approved");
          saveStatuses();
          renderCards();
        });
      card
        .querySelector(".admin-reject-button")
        ?.addEventListener("click", async () => {
          const requestId = card.dataset.requestId;
          const rejectionReason = window.prompt("Alasan penolakan lembur:");
          if (!rejectionReason?.trim()) return;
          if (requestId?.startsWith("api-overtime-")) {
            try {
              await apiRequest(
                `/overtime/${requestId.replace("api-overtime-", "")}/status`,
                {
                  method: "PATCH",
                  body: JSON.stringify({
                    status: "rejected",
                    approved_by: "Staf Admin",
                    rejection_reason: rejectionReason.trim(),
                  }),
                },
              );
            } catch (error) {
              notice.textContent = error.message;
              return;
            }
          }
          statusOverrides.set(requestId, "rejected");
          saveStatuses();
          renderCards();
        });
    });
    renderCards();
  }

  if (page === "lateness") {
    renderSubmittedLateReasons();
  }

  if (page === "calendar") {
    const scheduleForm = document.getElementById("admin-work-schedule-form");
    const scheduleInputs = {
      workStart: document.getElementById("admin-work-start"),
      workEnd: document.getElementById("admin-work-end"),
      breakStart: document.getElementById("admin-break-start"),
      breakEnd: document.getElementById("admin-break-end"),
    };
    const form = document.getElementById("admin-holiday-form");
    const dateInput = document.getElementById("admin-holiday-date");
    const nameInput = document.getElementById("admin-holiday-name");
    const roleInput = document.getElementById("admin-creator-role");
    const list = document.getElementById("admin-holiday-list");
    const empty = document.getElementById("admin-holiday-empty");
    const notice = document.getElementById("admin-calendar-notice");
    let holidays = readStoredArray(holidayStorageKey);

    async function syncCalendarFromApi() {
      try {
        const [schedulePayload, holidayPayload] = await Promise.all([
          apiRequest("/calendar/schedule"),
          apiRequest("/calendar/holidays"),
        ]);

        const schedule = schedulePayload?.data;
        if (schedule) {
          scheduleInputs.workStart.value = String(
            schedule.work_start || "07:00",
          ).slice(0, 5);
          scheduleInputs.workEnd.value = String(
            schedule.work_end || "17:00",
          ).slice(0, 5);
          scheduleInputs.breakStart.value = String(
            schedule.break_start || "12:00",
          ).slice(0, 5);
          scheduleInputs.breakEnd.value = String(
            schedule.break_end || "13:00",
          ).slice(0, 5);
          localStorage.setItem(
            scheduleStorageKey,
            JSON.stringify({
              workStart: scheduleInputs.workStart.value,
              workEnd: scheduleInputs.workEnd.value,
              breakStart: scheduleInputs.breakStart.value,
              breakEnd: scheduleInputs.breakEnd.value,
            }),
          );
        }

        if (Array.isArray(holidayPayload?.data)) {
          holidays = holidayPayload.data.map((holiday) => ({
            id: String(holiday.id),
            date: String(holiday.holiday_date || "").slice(0, 10),
            name: String(holiday.name || ""),
            createdBy: roleInput.value,
          }));
          localStorage.setItem(holidayStorageKey, JSON.stringify(holidays));
          renderHolidays();
        }
      } catch (error) {
        console.warn(
          "Sinkronisasi kalender API tidak tersedia:",
          error.message,
        );
      }
    }

    function readSchedule() {
      const defaults = {
        workStart: "07:00",
        workEnd: "17:00",
        breakStart: "12:00",
        breakEnd: "13:00",
      };
      try {
        const saved = JSON.parse(
          localStorage.getItem(scheduleStorageKey) || "null",
        );
        if (!saved || typeof saved !== "object") return defaults;
        return Object.fromEntries(
          Object.entries(defaults).map(([key, fallback]) => [
            key,
            typeof saved[key] === "string" && /^\d{2}:\d{2}$/.test(saved[key])
              ? saved[key]
              : fallback,
          ]),
        );
      } catch (error) {
        console.error(
          `Could not read ${scheduleStorageKey} from local storage.`,
          error,
        );
        return defaults;
      }
    }

    Object.entries(readSchedule()).forEach(([key, value]) => {
      scheduleInputs[key].value = value;
    });

    scheduleForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      const schedule = Object.fromEntries(
        Object.entries(scheduleInputs).map(([key, input]) => [
          key,
          input.value,
        ]),
      );
      if (
        !schedule.workStart ||
        !schedule.workEnd ||
        !schedule.breakStart ||
        !schedule.breakEnd ||
        !(
          schedule.workStart < schedule.breakStart &&
          schedule.breakStart < schedule.breakEnd &&
          schedule.breakEnd < schedule.workEnd
        )
      ) {
        notice.textContent =
          "Jadwal tidak valid. Pastikan jam masuk < mulai istirahat < selesai istirahat < selesai kerja.";
        notice.setAttribute("role", "alert");
        return;
      }

      localStorage.setItem(scheduleStorageKey, JSON.stringify(schedule));
      try {
        await apiRequest("/calendar/schedule", {
          method: "PUT",
          body: JSON.stringify({
            work_start: schedule.workStart,
            work_end: schedule.workEnd,
            break_start: schedule.breakStart,
            break_end: schedule.breakEnd,
          }),
        });
        notice.setAttribute("role", "status");
        notice.textContent =
          "Jadwal kerja berhasil disimpan ke server dan terlihat oleh seluruh perangkat.";
      } catch (error) {
        notice.setAttribute("role", "alert");
        notice.textContent = `${error.message} Jadwal lokal tetap tersimpan pada perangkat ini.`;
      }
    });

    function renderHolidays() {
      const storedCount = holidays.length;
      holidays = holidays.filter(
        (holiday) =>
          holiday &&
          typeof holiday.id === "string" &&
          typeof holiday.date === "string" &&
          typeof holiday.name === "string" &&
          typeof holiday.createdBy === "string",
      );
      if (holidays.length < storedCount) {
        console.error("Ignoring malformed holiday entries from local storage.");
      }
      holidays.sort((left, right) => left.date.localeCompare(right.date));
      list.innerHTML = holidays
        .map(
          (holiday) => `
                <article class="admin-holiday-item">
                    <span><strong>${escapeHtml(holiday.name)}</strong><small>${escapeHtml(holiday.date)} · Diinput oleh ${escapeHtml(holiday.createdBy)}</small></span>
                    <button class="admin-delete-button" type="button" data-holiday-id="${escapeHtml(holiday.id)}">Hapus</button>
                </article>
            `,
        )
        .join("");
      empty.hidden = holidays.length > 0;
    }

    function escapeHtml(value) {
      return String(value).replace(
        /[&<>"']/g,
        (character) =>
          ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
          })[character],
      );
    }

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const date = dateInput.value;
      const name = nameInput.value.trim();
      if (!date || !name) {
        form.reportValidity();
        return;
      }

      const existing = holidays.find((holiday) => holiday.date === date);
      try {
        if (existing) {
          const payload = await apiRequest(
            `/calendar/holidays/${existing.id}`,
            {
              method: "PATCH",
              body: JSON.stringify({ holiday_date: date, name }),
            },
          );
          existing.name = name;
          existing.createdBy = roleInput.value;
        } else {
          const payload = await apiRequest("/calendar/holidays", {
            method: "POST",
            body: JSON.stringify({
              holiday_date: date,
              name,
              category: "holiday",
            }),
          });
          holidays.push({
            id: String(payload.data.id),
            date,
            name,
            createdBy: roleInput.value,
          });
        }
        localStorage.setItem(holidayStorageKey, JSON.stringify(holidays));
        nameInput.value = "";
        notice.setAttribute("role", "status");
        notice.textContent = "Hari libur berhasil disimpan ke server.";
        renderHolidays();
      } catch (error) {
        notice.setAttribute("role", "alert");
        notice.textContent = error.message;
      }
    });

    list.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-holiday-id]");
      if (!button) return;
      const holidayId = button.dataset.holidayId;
      try {
        await apiRequest(`/calendar/holidays/${holidayId}`, {
          method: "DELETE",
        });
        holidays = holidays.filter((holiday) => holiday.id !== holidayId);
        localStorage.setItem(holidayStorageKey, JSON.stringify(holidays));
        notice.setAttribute("role", "status");
        notice.textContent = "Hari libur berhasil dihapus dari server.";
        renderHolidays();
      } catch (error) {
        notice.setAttribute("role", "alert");
        notice.textContent = error.message;
      }
    });

    syncCalendarFromApi();
    renderHolidays();
  }
})();

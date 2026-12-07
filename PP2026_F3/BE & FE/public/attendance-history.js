(() => {
    let apiAttendanceCache = null;
    let apiOvertimeCache = null;
    let historySyncInFlight = false;
    const periodTitle = document.getElementById('history-period-title');
    const periodRange = document.getElementById('history-period-range');
    const periodLabel = document.getElementById('history-period-label');
    const metrics = document.getElementById('history-metrics');
    const summaryTitle = document.getElementById('history-summary-title');
    const sectionTitle = document.getElementById('history-section-title');
    const sectionHeading = document.querySelector('.history-section-heading');
    const recordCount = document.getElementById('history-record-count');
    const filters = document.getElementById('history-filters');
    const recordsContainer = document.getElementById('history-records');
    const emptyMessage = document.getElementById('history-empty');
    const downloadButton = document.getElementById('history-download');
    let activeFilter = 'all';
    let activeRecords = [];

    const monthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' });
    const shortMonthFormatter = new Intl.DateTimeFormat('id-ID', { month: 'short', timeZone: 'UTC' });
    const weekdayFormatter = new Intl.DateTimeFormat('id-ID', { weekday: 'long', timeZone: 'UTC' });
    const todayParts = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
            day: 'numeric',
            month: 'numeric',
            year: 'numeric',
            timeZone: 'Asia/Jakarta',
        }).formatToParts(new Date()).map(({ type, value }) => [type, value]),
    );
    let selectedDate = new Date(Date.UTC(
        Number(todayParts.year),
        Number(todayParts.month) - 1,
        Number(todayParts.day),
    ));

    function getMonthlyRecords() {
        const year = selectedDate.getUTCFullYear();
        const month = selectedDate.getUTCMonth();
        const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
        const dates = [];
        for (let day = 1; day <= daysInMonth; day += 1) {
            const date = new Date(Date.UTC(year, month, day));
            if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) dates.push(date);
        }

        return dates.slice(-20).reverse().map((date, index) => {
            if (index === 0) return { date, category: 'ontime', time: '08:15 - 17:30 WIB', duration: '9 Jam 15 Mnt' };
            if (index === 1) return { date, category: 'late', time: '08:42 - 17:35 WIB', duration: '8 Jam 53 Mnt', note: 'Kendala kemacetan parah di Jl. Setiabudi' };
            if (index === 2) return { date, category: 'overtime', time: '08:20 - 21:00 WIB', duration: '12 Jam 40 Mnt', note: 'Penyelesaian Pengerjaan Kantor.' };
            return { date, category: 'ontime', time: '08:05 - 17:00 WIB', duration: '8 Jam 55 Mnt' };
        });
    }

    function getRecords() {
        if (Array.isArray(apiAttendanceCache) || Array.isArray(apiOvertimeCache)) {
            return getApiRecordsForSelectedMonth();
        }
        return [];
    }

    function renderMetrics() {
        const records = getRecords();
        const ontimeDates = new Set();
        const lateDates = new Set();
        const overtimeDates = new Set();
        let overtimeHoursSum = 0;

        records.forEach((rec) => {
            const key = rec.date instanceof Date
                ? rec.date.toISOString().slice(0, 10)
                : String(rec.date || "");
            if (rec.category === "ontime") ontimeDates.add(key);
            if (rec.category === "late") lateDates.add(key);
            if (rec.category === "overtime") {
                overtimeDates.add(key);
                overtimeHoursSum += Number(rec.overtimeHours || 0);
            }
        });

        const presentDays = ontimeDates.size;
        const lateDays = lateDates.size;
        const overtimeDays = overtimeDates.size;
        const hoursLabel = Number(overtimeHoursSum).toFixed(1).replace(/\.0$/, "");
        const items = [
            ["✓", "Total Hadir", String(presentDays), "Hari", "green wide"],
            ["◉", "Terlambat", String(lateDays), "Hari", "orange"],
            ["◴", "Lembur", String(overtimeDays), `Hari · ${hoursLabel} Jam`, "blue"],
        ];

        metrics.innerHTML = items.map(([icon, label, value, unit, color]) => `
            <div class="history-metric ${color}">
                <span class="history-metric-icon" aria-hidden="true">${icon}</span>
                <span class="history-metric-copy"><small>${label}</small><strong>${value} <span>${unit}</span></strong></span>
            </div>
        `).join("");
    }
    function renderPeriod() {
        const year = selectedDate.getUTCFullYear();
        periodLabel.textContent = 'PERIODE PRESENSI';
        sectionHeading.hidden = false;
        periodTitle.textContent = `${monthFormatter.format(selectedDate)} ${year}`;
        periodRange.textContent = '';
        summaryTitle.textContent = 'Ringkasan Bulan Ini';
        sectionTitle.textContent = 'Catatan Harian';
        downloadButton.textContent = '⇩　Unduh Rekap Bulanan (PDF)';

        renderMetrics();
        renderRecords();
    }

    function recordMarkup(record) {
        const category = record.category;
        const status = category === 'absent'
            ? 'Tidak Hadir'
            : category === 'late'
                ? (record.statusLabel || 'Terlambat')
                : category === 'overtime'
                    ? (record.statusLabel || 'Lembur')
                    : 'Tepat Waktu';
        const symbol = category === 'absent' ? '✕' : category === 'late' ? '◉' : category === 'overtime' ? '◷' : '✓';
        const date = record.date;
        const noteHeading = category === 'late'
            ? 'Alasan Keterlambatan'
            : category === 'overtime'
                ? 'Keterangan Lembur'
                : 'Keterangan';
        return `
            <article class="history-record-card" data-category="${category}">
                <div class="history-record-heading">
                    <strong class="history-record-date"><span class="record-symbol ${category}">${symbol}</span>${weekdayFormatter.format(date)}, ${date.getUTCDate()} ${shortMonthFormatter.format(date)} ${date.getUTCFullYear()}</strong>
                    <span class="history-status ${category}">${status}</span>
                </div>
                <div class="history-record-work">
                    <span><small>Jam Kerja</small><strong>${record.time}</strong></span>
                    <span class="history-duration">${record.duration}</span>
                </div>
                ${record.note ? `<p class="history-record-note"><strong>${noteHeading}</strong>${record.note}</p>` : ''}
            </article>
        `;
    }

    function renderRecords() {
        activeRecords = getRecords();
        filters.hidden = false;
        recordsContainer.hidden = false;
        recordCount.textContent = `${activeRecords.length} Aktivitas Tercatat`;
        recordsContainer.innerHTML = activeRecords.map(recordMarkup).join('');
        updateFilterButtons();
    }

    function updateFilterButtons() {
        const counts = activeRecords.reduce((result, record) => {
            if (Object.prototype.hasOwnProperty.call(result, record.category)) {
                result[record.category] += 1;
            }
            return result;
        }, { ontime: 0, late: 0, overtime: 0, absent: 0 });

        filters.querySelectorAll('.history-filter').forEach((button) => {
            const filter = button.dataset.filter;
            const count = filter === 'all' ? activeRecords.length : counts[filter];
            const label = button.dataset.label;
            button.textContent = `${label} (${count})`;
            button.classList.toggle('active', filter === activeFilter);
        });
        let visibleCount = 0;
        recordsContainer.querySelectorAll('.history-record-card').forEach((card) => {
            const visible = activeFilter === 'all' || card.dataset.category === activeFilter;
            card.hidden = !visible;
            if (visible) visibleCount += 1;
        });
        emptyMessage.hidden = visibleCount > 0;
    }

    filters.querySelectorAll('.history-filter').forEach((button) => {
        button.addEventListener('click', () => {
            activeFilter = button.dataset.filter;
            updateFilterButtons();
        });
    });

    document.getElementById('history-previous').addEventListener('click', () => {
        selectedDate.setUTCMonth(selectedDate.getUTCMonth() - 1);
        renderPeriod();
    });
    document.getElementById('history-next').addEventListener('click', () => {
        selectedDate.setUTCMonth(selectedDate.getUTCMonth() + 1);
        renderPeriod();
    });
    downloadButton.addEventListener('click', () => window.print());

    renderPeriod();

    const HISTORY_API_BASE = "/api/v1";
    let HISTORY_EMPLOYEE_ID = resolveF3EmployeeId("01929b4a-5f10-7a22-9d44-3c8f1b2e7a90");

const F3_UUID_V7_FALLBACK = "01929b4a-5f10-7a22-9d44-3c8f1b2e7a90";
const F3_UUID_V7_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isF3UuidV7(v) { return typeof v === "string" && F3_UUID_V7_RE.test(v.trim()); }
function resolveF3EmployeeId(currentId) {
  const winId = window.__F3_EMPLOYEE_ID__ || localStorage.getItem("f3-employee-id") || "";
  if (isF3UuidV7(winId)) return winId.trim();
  if (isF3UuidV7(currentId)) return currentId.trim();
  return F3_UUID_V7_FALLBACK;
}
function getF3AuthHeaders() {
  const token = window.__F3_TOKEN__ || localStorage.getItem("f3-auth-token") || "";
  return token ? { "Accept": "application/json", "Authorization": "Bearer " + token } : { "Accept": "application/json" };
}
async function resolveContractEmployeeId(fallbackId) {
  const initialId = resolveF3EmployeeId(fallbackId);
  const akunId = window.__F3_AKUN_ID__ || localStorage.getItem("f3-akun-id") || "";
  const token = window.__F3_TOKEN__ || localStorage.getItem("f3-auth-token") || "";
  if (window.F3ContractAdapter && typeof window.F3ContractAdapter.loadF3UserContext === "function") {
    try {
      const ctx = await window.F3ContractAdapter.loadF3UserContext({ akunId, employeeId: initialId, token });
      if (ctx && isF3UuidV7(ctx.employeeId)) return ctx.employeeId;
    } catch (_) {}
  }
  return initialId;
}

    function parseUtcDateFromString(dateStr) {
        const clean = String(dateStr || "").slice(0, 10);
        const parts = clean.split("-");
        if (parts.length !== 3) return null;
        const y = Number(parts[0]);
        const m = Number(parts[1]);
        const d = Number(parts[2]);
        if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return null;
        return new Date(Date.UTC(y, m - 1, d));
    }

    function extractClockHm(dtOrTime) {
        if (!dtOrTime) return "";
        const match = String(dtOrTime).match(/(\d{2}:\d{2})/);
        return match ? match[1] : "";
    }

    function formatDurationBetweenHm(startHm, endHm) {
        if (!/^\d{2}:\d{2}$/.test(startHm) || !/^\d{2}:\d{2}$/.test(endHm)) return "";
        const [sh, sm] = startHm.split(":").map(Number);
        const [eh, em] = endHm.split(":").map(Number);
        let diff = (eh * 60 + em) - (sh * 60 + sm);
        if (diff <= 0) diff += 24 * 60;
        const h = Math.floor(diff / 60);
        const m = diff % 60;
        if (h > 0 && m > 0) return `${h} Jam ${m} Mnt`;
        if (h > 0) return `${h} Jam`;
        return `${m} Mnt`;
    }

    function getJakartaNowParts() {
        const parts = Object.fromEntries(
            new Intl.DateTimeFormat('en-GB', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit',
                hourCycle: 'h23',
                timeZone: 'Asia/Jakarta'
            }).formatToParts(new Date()).map(({ type, value }) => [type, value])
        );
        return {
            dateKey: `${parts.year}-${parts.month}-${parts.day}`,
            minutes: Number(parts.hour) * 60 + Number(parts.minute)
        };
    }

    function getScheduleWorkEndMinutes() {
        let workEndStr = "17:00";
        try {
            const rawSchedule = localStorage.getItem("attendance-admin-schedule") || localStorage.getItem("admin_work_schedule");
            if (rawSchedule) {
                const parsed = JSON.parse(rawSchedule);
                if (parsed && typeof parsed.workEnd === "string" && /^\d{2}:\d{2}$/.test(parsed.workEnd)) {
                    workEndStr = parsed.workEnd;
                }
            }
        } catch (_) {}
        const [eh, em] = workEndStr.split(":").map(Number);
        return (Number.isFinite(eh) ? eh : 17) * 60 + (Number.isFinite(em) ? em : 0);
    }

    function isHolidayDateKey(dateKey) {
        try {
            const rawHolidays = localStorage.getItem("attendance-admin-holidays") || localStorage.getItem("admin_holidays");
            if (!rawHolidays) return false;
            const parsed = JSON.parse(rawHolidays);
            if (Array.isArray(parsed)) {
                return parsed.some((item) => String(item?.date || item?.holiday_date || "").slice(0, 10) === dateKey);
            }
            if (parsed && typeof parsed === "object") {
                return Boolean(parsed[dateKey]);
            }
        } catch (_) {}
        return false;
    }

    function getApiRecordsForSelectedMonth() {
        const targetYear = selectedDate.getUTCFullYear();
        const targetMonth = selectedDate.getUTCMonth();
        const combined = [];
        const jakartaNow = getJakartaNowParts();
        const workEndMinutes = getScheduleWorkEndMinutes();
        const attendedOrHolidayDateKeys = new Set();

        if (Array.isArray(apiAttendanceCache)) {
            apiAttendanceCache.forEach((row) => {
                const dateKey = String(row.attendance_date || row.date || "").slice(0, 10);
                const dt = parseUtcDateFromString(dateKey);
                if (!dt || dt.getUTCFullYear() !== targetYear || dt.getUTCMonth() !== targetMonth) return;

                const statusLower = String(row.status || "").trim().toLowerCase();
                const inHm = extractClockHm(row.clock_in || row.check_in);
                const outHm = extractClockHm(row.clock_out || row.check_out);
                const isAbsent = statusLower === "tidak hadir" || statusLower === "tidak_hadir" || statusLower === "absent" || (!inHm && statusLower !== "terlambat" && statusLower !== "late" && statusLower !== "tepat_waktu" && statusLower !== "ontime" && statusLower !== "on_time" && statusLower !== "hadir");

                if (isAbsent) {
                    if (isHolidayDateKey(dateKey)) return;
                    if (dateKey > jakartaNow.dateKey) return;
                    if (dateKey === jakartaNow.dateKey && jakartaNow.minutes < workEndMinutes) return;

                    combined.push({
                        date: dt,
                        category: "absent",
                        time: "--:-- - --:-- WIB",
                        duration: "0 Jam",
                        note: row.note || "Tidak melakukan presensi hingga jam kerja berakhir.",
                        overtimeHours: 0,
                    });
                    return;
                }

                attendedOrHolidayDateKeys.add(dateKey);
                const category = (statusLower === "terlambat" || statusLower === "late") ? "late" : "ontime";
                const timeRange = inHm && outHm
                    ? `${inHm} - ${outHm} WIB`
                    : (inHm ? `${inHm} - --:-- WIB` : "Belum tercatat");
                const durationText = (inHm && outHm)
                    ? formatDurationBetweenHm(inHm, outHm)
                    : (category === "late" ? "Terlambat" : "Tepat Waktu");

                combined.push({
                    date: dt,
                    category,
                    time: timeRange,
                    duration: durationText,
                    note: row.late_reason || row.note || (row.scanner_location ? `Lokasi: ${row.scanner_location}` : ""),
                    overtimeHours: 0,
                });
            });
        }

        // Jika tanggal hari ini sudah melewati jam kerja dan belum ada row hadir/libur di cache API, tambahkan 1 entri Tidak Hadir
        const todayDt = parseUtcDateFromString(jakartaNow.dateKey);
        if (
            todayDt &&
            todayDt.getUTCFullYear() === targetYear &&
            todayDt.getUTCMonth() === targetMonth &&
            jakartaNow.minutes >= workEndMinutes &&
            !isHolidayDateKey(jakartaNow.dateKey) &&
            !attendedOrHolidayDateKeys.has(jakartaNow.dateKey) &&
            !combined.some((rec) => rec.date.toISOString().slice(0, 10) === jakartaNow.dateKey && rec.category === "absent")
        ) {
            combined.push({
                date: todayDt,
                category: "absent",
                time: "--:-- - --:-- WIB",
                duration: "0 Jam",
                note: "Tidak melakukan presensi hingga jam kerja berakhir.",
                overtimeHours: 0,
            });
        }

        if (Array.isArray(apiOvertimeCache)) {
            apiOvertimeCache.forEach((item) => {
                if (String(item.status || "").toLowerCase() !== "approved") return;
                const dt = parseUtcDateFromString(item.overtime_date || item.date);
                if (!dt || dt.getUTCFullYear() !== targetYear || dt.getUTCMonth() !== targetMonth) return;

                const hoursNum = Number(item.duration_hours || 0);
                const hoursText = Number.isFinite(hoursNum) ? hoursNum.toFixed(1).replace(/\.0$/, "") : "0";
                const statusLabel = "Disetujui";

                combined.push({
                    date: dt,
                    category: "overtime",
                    time: `Lembur ${hoursText} Jam`,
                    duration: `${hoursText} Jam`,
                    note: item.reason ? `${item.reason} (${statusLabel})` : `Status: ${statusLabel}`,
                    overtimeHours: Number.isFinite(hoursNum) ? hoursNum : 0,
                });
            });
        }

        combined.sort((a, b) => b.date.getTime() - a.date.getTime());
        return combined;
    }

    async function syncHistoryFromApi() {
        if (historySyncInFlight) return;
        historySyncInFlight = true;
        HISTORY_EMPLOYEE_ID = await resolveContractEmployeeId(HISTORY_EMPLOYEE_ID);
        try {
            const [attRes, otRes] = await Promise.all([
                fetch(`${HISTORY_API_BASE}/attendance?employee_id=${encodeURIComponent(HISTORY_EMPLOYEE_ID)}`, { headers: getF3AuthHeaders() }),
                fetch(`${HISTORY_API_BASE}/overtime?employee_id=${encodeURIComponent(HISTORY_EMPLOYEE_ID)}`, { headers: getF3AuthHeaders() })
            ]);

            if (attRes.ok) {
                const attJson = await attRes.json();
                if (attJson.status === "success" && Array.isArray(attJson.data)) {
                    apiAttendanceCache = attJson.data;
                }
            }

            if (otRes.ok) {
                const otJson = await otRes.json();
                if (otJson.status === "success" && Array.isArray(otJson.data)) {
                    apiOvertimeCache = otJson.data;
                }
            }

            renderPeriod();
        } catch (err) {
            console.warn("Gagal sinkronisasi riwayat dari API:", err);
        } finally {
            historySyncInFlight = false;
        }
    }

    syncHistoryFromApi();
})();

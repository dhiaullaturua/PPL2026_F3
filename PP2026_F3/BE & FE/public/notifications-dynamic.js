(() => {
    const emptyNoticeEl = document.getElementById("notice-empty");
    const noticeContainer = document.querySelector("main.page-shell, main.page") || (emptyNoticeEl && emptyNoticeEl.parentElement);
    if (!noticeContainer || !emptyNoticeEl) return;

    const UUID_V7_REGEX =
        /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    const FALLBACK_IDENTITY = Object.freeze({
        accountId: "01929b4a-83a1-7d55-8b12-9f7c2e4a6b10",
        employeeId: "01929b4a-5f10-7a22-9d44-3c8f1b2e7a90",
        employeeNumber: "PEG-001",
        name: "Karyawan F3",
        roleCode: "karyawan",
        jobId: "01929b4a-6a11-7b33-8c11-4d9e2f3a8b11",
        jobTitle: "Staf Operasional",
        workStatus: "Karyawan",
        accountStatus: "aktif"
    });

    function isValidUuidV7(value) {
        return typeof value === "string" && UUID_V7_REGEX.test(value.trim());
    }

    function normalizeIdentity({ account = {}, sdm = {} } = {}) {
        const safeAccount = account && typeof account === "object" ? account : {};
        const safeSdm = sdm && typeof sdm === "object" ? sdm : {};

        const accountId = isValidUuidV7(safeAccount.akunId)
            ? safeAccount.akunId
            : FALLBACK_IDENTITY.accountId;

        const employeeId = isValidUuidV7(safeSdm.employeeId)
            ? safeSdm.employeeId
            : isValidUuidV7(safeAccount.employeeId)
                ? safeAccount.employeeId
                : FALLBACK_IDENTITY.employeeId;

        return {
            accountId,
            employeeId,
            employeeNumber: safeSdm.nomorPegawai ?? FALLBACK_IDENTITY.employeeNumber,
            name: safeSdm.namaLengkap ?? safeAccount.nama ?? FALLBACK_IDENTITY.name,
            roleCode: safeAccount.kodePeran ?? FALLBACK_IDENTITY.roleCode,
            jobId: safeSdm.jabatanId ?? FALLBACK_IDENTITY.jobId,
            jobTitle: safeSdm.namaJabatan ?? safeAccount.jabatan ?? FALLBACK_IDENTITY.jobTitle,
            workStatus: safeSdm.statusKerja ?? FALLBACK_IDENTITY.workStatus,
            accountStatus: safeAccount.status ?? FALLBACK_IDENTITY.accountStatus
        };
    }

    async function fetchJsonWithAuth(url, token = "", options = {}) {
        const headers = {
            Accept: "application/json",
            ...(options.headers || {})
        };
        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }
        const response = await fetch(url, { ...options, headers });
        let payload = null;
        try {
            payload = await response.json();
        } catch (_) {
            payload = null;
        }
        if (!response.ok) {
            const error = new Error(payload?.message || payload?.error || `HTTP ${response.status}`);
            error.status = response.status;
            error.code = payload?.code || `HTTP_${response.status}`;
            error.payload = payload;
            throw error;
        }
        return payload;
    }

    async function loadF3UserContext({ baseUrl = "", akunId = "", employeeId = "", token = "" } = {}) {
        let accountData = {};
        let sdmData = {};

        if (isValidUuidV7(akunId)) {
            try {
                accountData = await fetchJsonWithAuth(`${baseUrl}/api/v1/identitas/akun/${akunId}`, token);
            } catch (err) {
                if (![400, 401, 403, 404].includes(err.status)) {
                    throw err;
                }
            }
        }

        const resolvedEmployeeId = isValidUuidV7(employeeId) ? employeeId : accountData?.employeeId;
        if (isValidUuidV7(resolvedEmployeeId)) {
            try {
                sdmData = await fetchJsonWithAuth(`${baseUrl}/api/v1/referensi/sdm/${resolvedEmployeeId}`, token);
            } catch (err) {
                if (![400, 401, 403, 404].includes(err.status)) {
                    throw err;
                }
            }
        }

        return normalizeIdentity({ account: accountData, sdm: sdmData });
    }

    window.F3ContractAdapter = {
        FALLBACK_IDENTITY,
        isValidUuidV7,
        normalizeIdentity,
        fetchJsonWithAuth,
        loadF3UserContext
    };

    let activeUserContext = normalizeIdentity({
        account: {
            akunId: window.__F3_AKUN_ID__ || localStorage.getItem("f3-akun-id") || "",
            employeeId: window.__F3_EMPLOYEE_ID__ || localStorage.getItem("f3-employee-id") || ""
        }
    });

    const readIds = new Set(JSON.parse(localStorage.getItem("attendance-read-notifications") || "[]"));
    let activeFilter = "all";

    function getWibParts() {
        const now = new Date();
        const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Jakarta",
            year: "numeric", month: "2-digit", day: "2-digit",
            hour: "2-digit", minute: "2-digit", hour12: false
        }).formatToParts(now);
        const map = {};
        parts.forEach((p) => { map[p.type] = p.value; });
        const hour = Number(map.hour || 0);
        const minute = Number(map.minute || 0);
        return {
            dateKey: `${map.year}-${map.month}-${map.day}`,
            timeLabel: `${String(hour).padStart(2, "0")}.${String(minute).padStart(2, "0")} WIB`,
            totalMinutes: hour * 60 + minute
        };
    }

    function buildDynamicNotifications() {
        const items = [];
        const wib = getWibParts();
        const reminderEnabled = localStorage.getItem("attendance-reminder-enabled") !== "false";
        const shiftStartMinutes = 7 * 60;

        if (reminderEnabled && wib.totalMinutes >= shiftStartMinutes - 15 && wib.totalMinutes <= shiftStartMinutes) {
            items.push({
                id: `reminder-0700-${wib.dateKey}`,
                group: "HARI INI",
                category: "announcement",
                icon: "◴",
                meta: "PENGINGAT KEHADIRAN",
                metaClass: "blue",
                title: "15 Menit Lagi Menuju Jam 07:00 WIB",
                description: `Segera bersiap untuk melakukan presensi (${activeUserContext.name}) sebelum jam kerja pukul 07:00 WIB dimulai.`,
                time: wib.timeLabel
            });
        }

        let overtimeList = [];
        try {
            const raw = JSON.parse(localStorage.getItem("attendance-overtime-requests") || "[]");
            if (Array.isArray(raw)) overtimeList = raw;
        } catch (_) {}

        overtimeList.forEach((req, idx) => {
            if (!req || typeof req !== "object") return;
            const baseId = String(req.id || idx);
            const titleText = req.title || "Pengajuan Lembur";
            const durText = req.duration ? ` (${req.duration} jam)` : "";
            const dateText = req.date || wib.dateKey;
            const actorEmployeeId = isValidUuidV7(req.employeeId) ? req.employeeId : activeUserContext.employeeId;

            if (req.status === "approved") {
                items.push({
                    id: `ot-approved-${baseId}`,
                    group: "TERBARU",
                    category: "overtime",
                    icon: "✓",
                    meta: "LEMBUR DISETUJUI",
                    metaClass: "blue",
                    title: `${titleText} Diterima${durText}`,
                    description: req.approver || `Pengajuan lembur (${actorEmployeeId}) telah disetujui.`,
                    time: dateText
                });
            } else if (req.status === "rejected") {
                items.push({
                    id: `ot-rejected-${baseId}`,
                    group: "TERBARU",
                    category: "overtime",
                    icon: "!",
                    meta: "LEMBUR DITOLAK",
                    metaClass: "",
                    title: `${titleText} Ditolak${durText}`,
                    description: req.approver || `Pengajuan lembur (${actorEmployeeId}) tidak disetujui.`,
                    time: dateText
                });
            } else {
                items.push({
                    id: `ot-pending-${baseId}`,
                    group: "TERBARU",
                    category: "overtime",
                    icon: "◴",
                    meta: "PENGAJUAN LEMBUR",
                    metaClass: "",
                    title: `${titleText} Diajukan${durText}`,
                    description: `Pengajuan lembur (${actorEmployeeId}) telah dikirim dan menunggu persetujuan.`,
                    time: dateText
                });
            }
        });
        return items;
    }

    function renderDynamicNotifications() {
        noticeContainer.querySelectorAll(".notice-day, .notification-card").forEach((el) => el.remove());
        const grouped = new Map();
        buildDynamicNotifications().forEach((item) => {
            if (!grouped.has(item.group)) grouped.set(item.group, []);
            grouped.get(item.group).push(item);
        });
        grouped.forEach((cards, groupLabel) => {
            const dayEl = document.createElement("div");
            dayEl.className = "notice-day";
            dayEl.textContent = groupLabel;
            noticeContainer.insertBefore(dayEl, emptyNoticeEl);
            cards.forEach((item) => {
                const sec = document.createElement("section");
                sec.className = "notification-card";
                sec.dataset.category = item.category;
                sec.dataset.id = item.id;
                const iconSpan = document.createElement("span");
                iconSpan.className = "notice-icon";
                iconSpan.textContent = item.icon;
                const bodyDiv = document.createElement("div");
                bodyDiv.className = "notice-content";
                const metaDiv = document.createElement("div");
                metaDiv.className = `notice-meta ${item.metaClass}`.trim();
                metaDiv.textContent = item.meta;
                const h2 = document.createElement("h2");
                h2.className = "notice-title";
                h2.textContent = item.title;
                const p = document.createElement("p");
                p.className = "notice-description";
                p.textContent = item.description;
                const small = document.createElement("small");
                small.className = "notice-time";
                small.textContent = item.time;
                bodyDiv.append(metaDiv, h2, p, small);
                const dot = document.createElement("span");
                dot.className = "notice-dot";
                const btn = document.createElement("button");
                btn.className = "notice-more";
                btn.type = "button";
                btn.setAttribute("aria-label", "Tandai sudah dibaca");
                btn.textContent = "⋮";
                sec.append(iconSpan, bodyDiv, dot, btn);
                noticeContainer.insertBefore(sec, emptyNoticeEl);
            });
        });
        updateNotifications();
    }

    function updateNotifications() {
        const cards = Array.from(document.querySelectorAll(".notification-card"));
        let visibleCount = 0;
        let unreadCount = 0;
        cards.forEach((card) => {
            const isRead = readIds.has(card.dataset.id);
            card.classList.toggle("read", isRead);
            if (isRead) card.setAttribute("aria-label", "Notifikasi sudah dibaca");
            const matchesFilter = activeFilter === "all" || card.dataset.category === activeFilter;
            card.hidden = !matchesFilter;
            if (matchesFilter) visibleCount += 1;
            if (!isRead) unreadCount += 1;
        });
        const unreadEl = document.getElementById("unread-count");
        const totalEl = document.getElementById("total-count");
        const annEl = document.getElementById("announcement-count");
        const otEl = document.getElementById("overtime-count");
        if (unreadEl) unreadEl.textContent = `${unreadCount} Baru`;
        if (totalEl) totalEl.textContent = cards.length;
        if (annEl) annEl.textContent = cards.filter((c) => c.dataset.category === "announcement").length;
        if (otEl) otEl.textContent = cards.filter((c) => c.dataset.category === "overtime").length;
        emptyNoticeEl.hidden = visibleCount !== 0;
        localStorage.setItem("attendance-read-notifications", JSON.stringify(Array.from(readIds)));
    }

    document.querySelectorAll(".filter-chip").forEach((button) => {
        button.addEventListener("click", () => {
            activeFilter = button.dataset.filter;
            document.querySelectorAll(".filter-chip").forEach((chip) => chip.classList.toggle("active", chip === button));
            updateNotifications();
        });
    });

    noticeContainer.addEventListener("click", (event) => {
        const button = event.target.closest(".notice-more");
        if (!button) return;
        const card = button.closest(".notification-card");
        if (!card) return;
        readIds.add(card.dataset.id);
        updateNotifications();
    });

    const markAllBtn = document.getElementById("mark-all-read");
    if (markAllBtn) {
        markAllBtn.addEventListener("click", () => {
            document.querySelectorAll(".notification-card").forEach((card) => readIds.add(card.dataset.id));
            updateNotifications();
        });
    }

    renderDynamicNotifications();

    const f1f2BaseUrl = String(
        window.__F1_F2_API_BASE__ || localStorage.getItem("f1-f2-api-base") || ""
    ).trim().replace(/\/+$/, "");
    const token = window.__F3_TOKEN__ || localStorage.getItem("f3-auth-token") || "";
    const akunId = window.__F3_AKUN_ID__ || localStorage.getItem("f3-akun-id") || "";
    const employeeId = window.__F3_EMPLOYEE_ID__ || localStorage.getItem("f3-employee-id") || "";
    if (f1f2BaseUrl && (token || isValidUuidV7(akunId) || isValidUuidV7(employeeId))) {
        loadF3UserContext({ baseUrl: f1f2BaseUrl, akunId, employeeId, token })
            .then((ctx) => {
                activeUserContext = ctx;
                renderDynamicNotifications();
            })
            .catch(() => {});
    }
})();

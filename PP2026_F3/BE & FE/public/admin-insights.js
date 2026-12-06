(() => {
    const page = document.body.dataset.adminPage;

    function readStoredObject(key) {
        try {
            const value = JSON.parse(localStorage.getItem(key) || '{}');
            if (value && typeof value === 'object' && !Array.isArray(value)) return value;
            console.error(`Expected ${key} in local storage to contain an object.`);
            return {};
        } catch (error) {
            console.error(`Could not read ${key} from local storage.`, error);
            return {};
        }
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

    if (page === 'monitor') {
        const clock = document.getElementById('admin-live-clock');
        const dateLabel = document.getElementById('admin-live-date');
        const scheduleRows = Array.from(document.querySelectorAll('[data-schedule-day]'));
        const scheduleNotice = document.getElementById('admin-weekly-schedule-notice');
        const scheduleStorageKey = 'attendance-admin-work-schedule';

        function defaultDay(day) {
            const isWeekend = day === 'saturday' || day === 'sunday';
            const mondaySchedule = day === 'monday';
            return {
                pattern: isWeekend ? 'holiday' : 'work',
                workStart: mondaySchedule ? '09:00' : '08:00',
                workEnd: '17:00',
                breakStart: mondaySchedule ? '15:00' : '12:00',
                breakEnd: mondaySchedule ? '16:00' : '13:00',
            };
        }

        function renderWeeklySchedule() {
            const saved = readStoredObject(scheduleStorageKey);
            scheduleRows.forEach((row) => {
                const day = row.dataset.scheduleDay;
                const current = day === 'monday'
                    ? defaultDay(day)
                    : saved.days && saved.days[day]
                    ? saved.days[day]
                    : saved.workStart && day !== 'saturday' && day !== 'sunday'
                        ? { ...saved, pattern: 'work' }
                        : defaultDay(day);
                const pattern = row.querySelector('[data-schedule-pattern]');
                pattern.value = current.pattern === 'holiday' ? 'holiday' : 'work';
                row.querySelectorAll('[data-schedule-time]').forEach((input) => {
                    input.value = pattern.value === 'holiday' ? '' : current[input.dataset.scheduleTime] || defaultDay(day)[input.dataset.scheduleTime];
                    input.disabled = pattern.value === 'holiday';
                });
                row.classList.toggle('is-holiday', pattern.value === 'holiday');
                pattern.addEventListener('change', () => {
                    const isHoliday = pattern.value === 'holiday';
                    row.classList.toggle('is-holiday', isHoliday);
                    row.querySelectorAll('[data-schedule-time]').forEach((input) => {
                        input.disabled = isHoliday;
                        if (isHoliday) input.value = '';
                        else if (!input.value) input.value = defaultDay(day)[input.dataset.scheduleTime];
                    });
                });
            });
        }

        document.getElementById('admin-weekly-schedule-save').addEventListener('click', () => {
            const days = {};
            let invalid = false;
            scheduleRows.forEach((row) => {
                const day = row.dataset.scheduleDay;
                const pattern = row.querySelector('[data-schedule-pattern]').value;
                if (pattern === 'holiday') {
                    days[day] = { pattern: 'holiday' };
                    return;
                }
                const entry = { pattern: 'work' };
                row.querySelectorAll('[data-schedule-time]').forEach((input) => {
                    entry[input.dataset.scheduleTime] = input.value;
                });
                if (!entry.workStart || !entry.breakStart || !entry.breakEnd || !entry.workEnd
                    || !(entry.workStart < entry.breakStart && entry.breakStart < entry.breakEnd && entry.breakEnd < entry.workEnd)) {
                    invalid = true;
                }
                days[day] = entry;
            });
            if (invalid) {
                scheduleNotice.textContent = 'Jadwal belum valid. Pastikan jam masuk < mulai istirahat < selesai istirahat < jam keluar.';
                scheduleNotice.setAttribute('role', 'alert');
                return;
            }
            const saved = readStoredObject(scheduleStorageKey);
            if (!writeStoredObject(scheduleStorageKey, { ...saved, days })) {
                scheduleNotice.textContent = 'Jadwal gagal disimpan. Periksa penyimpanan browser.';
                scheduleNotice.setAttribute('role', 'alert');
                return;
            }
            scheduleNotice.setAttribute('role', 'status');
            scheduleNotice.textContent = 'Jadwal mingguan tersimpan dan akan digunakan pada kalender serta presensi karyawan di perangkat ini.';
        });
        renderWeeklySchedule();

        const refreshClock = () => {
            const now = new Date();
            dateLabel.textContent = new Intl.DateTimeFormat('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
                timeZone: 'Asia/Jakarta',
            }).format(now);
            clock.textContent = new Intl.DateTimeFormat('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hourCycle: 'h23',
                timeZone: 'Asia/Jakarta',
            }).format(now);
        };
        refreshClock();
        window.setInterval(refreshClock, 1000);

        document.querySelectorAll('[data-quick-decision]').forEach((button) => {
            button.addEventListener('click', () => {
                const decisions = readStoredObject('attendance-admin-monitor-decisions');
                decisions['late-quick-001'] = button.dataset.quickDecision;
                if (!writeStoredObject('attendance-admin-monitor-decisions', decisions)) return;
                document.querySelector('.admin-quick-review').innerHTML = `
                    <p class="admin-decision-notice">Pengajuan Bambang Triantoro ${button.dataset.quickDecision === 'approved' ? 'diberi toleransi' : 'dicatat terlambat'}.</p>
                    <a href="?page=admin-keterlambatan">Lihat antrean verifikasi keterlambatan</a>
                `;
            });
        });

        document.getElementById('admin-sync-refresh').addEventListener('click', (event) => {
            const button = event.currentTarget;
            button.disabled = true;
            button.textContent = '✓';
            button.closest('.admin-sync-card').querySelector('p').textContent = 'Sinkronisasi diperbarui sekarang';
            window.setTimeout(() => {
                button.disabled = false;
                button.textContent = '↻';
            }, 900);
        });
    }

    if (page === 'recap') {
        const search = document.getElementById('admin-employee-search');
        const cards = Array.from(document.querySelectorAll('.admin-employee-card'));
        const empty = document.getElementById('admin-employee-empty');
        const tabs = Array.from(document.querySelectorAll('[data-recap-period]'));
        const rangeLabel = document.getElementById('admin-recap-range-label');
        const previousButton = document.getElementById('admin-recap-previous');
        const nextButton = document.getElementById('admin-recap-next');
        const listTitle = document.getElementById('admin-recap-list-title');
        const dateParts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Jakarta',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
        let selectedDate = new Date(Date.UTC(Number(dateParts.year), Number(dateParts.month) - 1, Number(dateParts.day)));
        let activePeriod = 'monthly';

        function periodBounds() {
            const start = new Date(selectedDate);
            const end = new Date(selectedDate);
            if (activePeriod === 'weekly') {
                const mondayOffset = (start.getUTCDay() + 6) % 7;
                start.setUTCDate(start.getUTCDate() - mondayOffset);
                end.setTime(start.getTime());
                end.setUTCDate(end.getUTCDate() + 4);
            } else if (activePeriod === 'monthly') {
                start.setUTCDate(1);
                end.setUTCMonth(end.getUTCMonth() + 1, 0);
            } else {
                start.setUTCMonth(0, 1);
                end.setUTCMonth(11, 31);
            }
            return { start, end };
        }

        function businessDays(start, end) {
            let count = 0;
            for (const date = new Date(start); date <= end; date.setUTCDate(date.getUTCDate() + 1)) {
                if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) count += 1;
            }
            return count;
        }

        function rangeText(start, end) {
            const dayMonth = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', timeZone: 'UTC' });
            const monthYear = new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
            if (activePeriod === 'yearly') return String(start.getUTCFullYear());
            if (activePeriod === 'monthly') return monthYear.format(start);
            const first = dayMonth.format(start);
            const last = dayMonth.format(end);
            const sameMonth = start.getUTCMonth() === end.getUTCMonth();
            return `${sameMonth ? `${start.getUTCDate()}–${end.getUTCDate()} ${new Intl.DateTimeFormat('id-ID', { month: 'long', timeZone: 'UTC' }).format(end)}` : `${first}–${last}`} ${end.getUTCFullYear()}`;
        }

        function renderEmployeeMetrics(workdayCount) {
            const months = workdayCount / 22;
            let attendanceTotal = 0;
            let scheduledTotal = 0;
            let overtimeTotal = 0;
            let latenessTotal = 0;
            cards.forEach((card) => {
                const rate = Number(card.dataset.attendanceRate);
                const present = Math.round(workdayCount * rate);
                const lateMinutes = Math.round(Number(card.dataset.lateMonth) * months);
                const overtime = Number(card.dataset.overtimeMonth) * months;
                const percent = workdayCount ? (present / workdayCount) * 100 : 0;
                card.querySelector('.admin-report-present').textContent = `${present} Hari`;
                card.querySelector('.admin-report-late').textContent = `${lateMinutes} mnt`;
                card.querySelector('.admin-report-overtime').textContent = `${overtime.toFixed(1)} Jam`;
                card.querySelector('.admin-report-rate').textContent = `${percent.toFixed(1)}%`;
                attendanceTotal += present;
                scheduledTotal += workdayCount;
                overtimeTotal += overtime;
                latenessTotal += lateMinutes;
            });
            document.getElementById('admin-recap-attendance').textContent = `${scheduledTotal ? (attendanceTotal / scheduledTotal * 100).toFixed(1) : '0.0'}%`;
            document.getElementById('admin-recap-overtime').textContent = `${overtimeTotal.toFixed(1)} Jam`;
            document.getElementById('admin-recap-lateness').textContent = `${latenessTotal} Menit`;
        }

        function filterEmployees() {
            const query = search.value.trim().toLocaleLowerCase('id-ID');
            let visible = 0;
            cards.forEach((card) => {
                const matches = card.dataset.employeeName.includes(query);
                card.hidden = !matches;
                visible += Number(matches);
            });
            empty.hidden = visible > 0;
        }

        function updatePeriod() {
            const { start, end } = periodBounds();
            const label = rangeText(start, end);
            const rangeStart = start.toISOString().slice(0, 10);
            const rangeEnd = end.toISOString().slice(0, 10);
            rangeLabel.textContent = label;
            document.body.dataset.reportPeriod = activePeriod;
            document.body.dataset.reportStart = rangeStart;
            document.body.dataset.reportEnd = rangeEnd;
            listTitle.firstChild.textContent = `Rekap Pegawai · ${label} `;
            renderEmployeeMetrics(businessDays(start, end));
        }

        tabs.forEach((tab) => tab.addEventListener('click', () => {
            activePeriod = tab.dataset.recapPeriod;
            tabs.forEach((item) => item.classList.toggle('active', item === tab));
            updatePeriod();
        }));
        search.addEventListener('input', filterEmployees);
        previousButton.addEventListener('click', () => {
            if (activePeriod === 'weekly') selectedDate.setUTCDate(selectedDate.getUTCDate() - 7);
            else if (activePeriod === 'monthly') selectedDate.setUTCMonth(selectedDate.getUTCMonth() - 1, 1);
            else selectedDate.setUTCFullYear(selectedDate.getUTCFullYear() - 1);
            updatePeriod();
        });
        nextButton.addEventListener('click', () => {
            if (activePeriod === 'weekly') selectedDate.setUTCDate(selectedDate.getUTCDate() + 7);
            else if (activePeriod === 'monthly') selectedDate.setUTCMonth(selectedDate.getUTCMonth() + 1, 1);
            else selectedDate.setUTCFullYear(selectedDate.getUTCFullYear() + 1);
            updatePeriod();
        });
        updatePeriod();
    }

    if (page === 'lateness') {
        const cards = Array.from(document.querySelectorAll('.admin-lateness-card'));
        const filters = Array.from(document.querySelectorAll('[data-reason-filter]'));
        const empty = document.getElementById('admin-late-empty');
        const decisions = readStoredObject('attendance-admin-lateness-decisions');

        function renderCards(filter = 'all') {
            let visibleCount = 0;
            cards.forEach((card) => {
                const resolved = Object.hasOwn(decisions, card.dataset.decisionId);
                const visible = !resolved && (filter === 'all' || card.dataset.reason === filter);
                card.hidden = !visible;
                visibleCount += Number(visible);
            });
            empty.hidden = visibleCount > 0;
            document.getElementById('admin-late-pending-count').textContent = String(
                Math.max(0, 14 - Object.keys(decisions).filter((id) => id.startsWith('late-')).length),
            );
        }

        filters.forEach((button) => {
            button.addEventListener('click', () => {
                filters.forEach((item) => item.classList.toggle('active', item === button));
                renderCards(button.dataset.reasonFilter);
            });
        });

        cards.forEach((card) => {
            card.querySelector('.admin-late-reject').addEventListener('click', () => decide(card, 'rejected'));
            card.querySelector('.admin-late-accept').addEventListener('click', () => decide(card, 'approved'));
        });

        function decide(card, decision) {
            decisions[card.dataset.decisionId] = decision;
            if (!writeStoredObject('attendance-admin-lateness-decisions', decisions)) return;
            card.hidden = true;
            renderCards(filters.find((button) => button.classList.contains('active')).dataset.reasonFilter);
        }

        renderCards();
    }

    if (page === 'logs') {
        const dateLabel = document.querySelector('.admin-log-toolbar > span');
        const search = document.getElementById('admin-log-search');
        const cards = Array.from(document.querySelectorAll('.admin-log-card'));
        const filters = Array.from(document.querySelectorAll('[data-log-filter]'));
        const empty = document.getElementById('admin-log-empty');
        let activeFilter = 'all';
        let loadedCount = cards.length;
        dateLabel.textContent = `◷ Hari ini, ${new Intl.DateTimeFormat('id-ID', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
            timeZone: 'Asia/Jakarta',
        }).format(new Date())} • ${new Intl.DateTimeFormat('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Jakarta',
        }).format(new Date())} WIB`;

        function filterLogs() {
            const query = search.value.trim().toLocaleLowerCase('id-ID');
            let visible = 0;
            cards.forEach((card) => {
                const matches = card.dataset.name.includes(query)
                    && (activeFilter === 'all' || card.dataset.logStatus === activeFilter);
                card.hidden = !matches;
                visible += Number(matches);
            });
            empty.hidden = visible > 0;
            document.getElementById('admin-log-visible').textContent = String(visible);
        }

        search.addEventListener('input', filterLogs);
        filters.forEach((button) => {
            button.addEventListener('click', () => {
                activeFilter = button.dataset.logFilter;
                filters.forEach((item) => item.classList.toggle('active', item === button));
                filterLogs();
            });
        });
        document.getElementById('admin-log-more').addEventListener('click', (event) => {
            event.currentTarget.textContent = `Data demo hanya menyediakan ${loadedCount} log terbaru.`;
            event.currentTarget.disabled = true;
        });
        document.getElementById('admin-log-refresh').addEventListener('click', (event) => {
            event.currentTarget.textContent = '✓';
            window.setTimeout(() => {
                event.currentTarget.textContent = '↻';
            }, 900);
        });
        filterLogs();
    }

    const modal = document.getElementById('admin-export-modal');
    if (!modal) return;

    const closeButton = modal.querySelector('.admin-modal-close');
    const dateSummary = document.getElementById('admin-export-dates');
    const customDates = document.getElementById('admin-custom-dates');
    const periodButtons = Array.from(modal.querySelectorAll('[data-export-period]'));
    const componentChecks = Array.from(modal.querySelectorAll('[data-export-component]'));
    const toggleAll = document.getElementById('admin-export-toggle-all');
    const submit = document.getElementById('admin-export-submit');
    let focusBeforeOpen;

    function openModal() {
        focusBeforeOpen = document.activeElement;
        modal.hidden = false;
        if (page === 'recap') {
            const startInput = document.getElementById('admin-export-start');
            const endInput = document.getElementById('admin-export-end');
            startInput.value = document.body.dataset.reportStart;
            endInput.value = document.body.dataset.reportEnd;
            setPeriod('custom');
            updateCustomRange();
        }
        closeButton.focus();
    }

    function closeModal() {
        modal.hidden = true;
        if (focusBeforeOpen instanceof HTMLElement) focusBeforeOpen.focus();
    }

    document.querySelectorAll('[data-open-export]').forEach((button) => {
        button.addEventListener('click', openModal);
    });
    closeButton.addEventListener('click', closeModal);
    modal.addEventListener('click', (event) => {
        if (event.target === modal) closeModal();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modal.hidden) closeModal();
    });

    function setPeriod(period) {
        periodButtons.forEach((button) => button.classList.toggle('active', button.dataset.exportPeriod === period));
        customDates.hidden = period !== 'custom';
        if (period === 'custom') {
            dateSummary.textContent = 'Pilih rentang tanggal kustom';
            updateSubmitState();
            return;
        }
        const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
            timeZone: 'Asia/Jakarta',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
        }).formatToParts(new Date()).map(({ type, value }) => [type, value]));
        const date = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
        if (period === 'previous') date.setUTCMonth(date.getUTCMonth() - 1);
        const firstDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
        const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0));
        const formatter = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
        const workDays = Array.from({ length: lastDay.getDate() }, (_, index) => {
            const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), index + 1));
            const weekday = day.getUTCDay();
            return weekday !== 0 && weekday !== 6 && !isFixedPublicHoliday(day);
        }).filter(Boolean).length;
        dateSummary.innerHTML = `${formatter.format(firstDay)} - ${formatter.format(lastDay)} <span>${workDays} Hari Kerja</span>`;
        updateFilename(firstDay, lastDay);
        updateSubmitState();
    }

    function updateFilename(start, end = start) {
        const format = (date) => `${date.getUTCDate()}-${new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(date)}-${date.getUTCFullYear()}`;
        document.getElementById('admin-export-filename').textContent = `Rekap_Presensi_${format(start)}_${format(end)}.pdf`;
    }

    function updateCustomRange() {
        const startValue = document.getElementById('admin-export-start').value;
        const endValue = document.getElementById('admin-export-end').value;
        const startInput = document.getElementById('admin-export-start');
        const endInput = document.getElementById('admin-export-end');
        endInput.min = startValue;
        startInput.max = endValue;
        if (!startValue || !endValue || startValue > endValue) {
            dateSummary.textContent = 'Pilih rentang tanggal yang valid';
            updateSubmitState();
            return;
        }
        const formatter = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
        const start = new Date(`${startValue}T00:00:00Z`);
        const end = new Date(`${endValue}T00:00:00Z`);
        const days = Array.from({ length: Math.floor((end - start) / 86400000) + 1 }, (_, index) => {
            const date = new Date(start.getTime() + index * 86400000);
            const weekday = date.getUTCDay();
            return weekday !== 0 && weekday !== 6 && !isFixedPublicHoliday(date);
        }).filter(Boolean).length;
        dateSummary.innerHTML = `${formatter.format(start)} - ${formatter.format(end)} <span>${days} Hari Kerja</span>`;
        updateFilename(start, end);
        updateSubmitState();
    }

    function updateSubmitState() {
        const mandatoryIncluded = componentChecks[0].checked;
        const period = periodButtons.find((button) => button.classList.contains('active')).dataset.exportPeriod;
        const validCustomRange = period !== 'custom'
            || (document.getElementById('admin-export-start').value
                && document.getElementById('admin-export-end').value
                && document.getElementById('admin-export-start').value <= document.getElementById('admin-export-end').value);
        submit.disabled = !mandatoryIncluded || !validCustomRange;
    }

    function isFixedPublicHoliday(date) {
        const fixedHolidays = new Set([
            '01-01', '05-01', '06-01', '08-17', '12-25',
        ]);
        const monthDay = `${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
        return fixedHolidays.has(monthDay);
    }

    periodButtons.forEach((button) => button.addEventListener('click', () => setPeriod(button.dataset.exportPeriod)));
    componentChecks.forEach((checkbox) => checkbox.addEventListener('change', updateSubmitState));
    document.getElementById('admin-export-start').addEventListener('change', updateCustomRange);
    document.getElementById('admin-export-end').addEventListener('change', updateCustomRange);
    toggleAll.addEventListener('click', () => {
        const shouldCheck = componentChecks.some((checkbox) => !checkbox.checked);
        componentChecks.forEach((checkbox, index) => {
            if (index > 0) checkbox.checked = shouldCheck;
        });
        toggleAll.textContent = shouldCheck ? 'Hapus Pilihan' : 'Pilih Semua';
        updateSubmitState();
    });
    submit.addEventListener('click', () => {
        if (page === 'recap') {
            modal.hidden = true;
            document.body.classList.add('admin-print-report');
            window.addEventListener('afterprint', () => document.body.classList.remove('admin-print-report'), { once: true });
            window.print();
            return;
        }
        window.addEventListener('afterprint', closeModal, { once: true });
        window.print();
    });
    setPeriod('current');
})();

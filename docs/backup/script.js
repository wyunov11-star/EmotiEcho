const API_BASE_URL = "http://127.0.0.1:8000";

let emotionChart = null;
let availableEmotions = [];
let selectedEmotions = new Map();

let editingEventId = null;
let editingReviewId = null;
let editingDreamId = null;
let editingSleepId = null;

let dreamSegments = [];

let preserveEventMessageOnReset = false;
let preserveReviewMessageOnReset = false;

document.addEventListener("DOMContentLoaded", () => {
    initializeDate();
    initializeNavigation();
    initializeEmotionChart();

    initializeEventForm();
    initializeEventDateTime();
    initializeEventEmotionSelection();

    initializeReviewForm();
    initializeReviewDate();
    initializeReviewSliders();

    initializeDreamForm();
    initializeSleepDateTime();
    initializeSleepForm();

    initialize24HourPickers();

    initializeDailyStatistics();

    loadDashboardData();
});


/* ========================================
   COMMON FUNCTIONS
======================================== */

function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function padTimeNumber(value) {
    return String(value).padStart(2, "0");
}


function initializeDate() {
    const dateElement = document.getElementById("current-date");

    if (!dateElement) return;

    dateElement.textContent = new Date().toLocaleDateString("zh-TW", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long"
    });
}


function setElementText(elementId, value) {
    const element = document.getElementById(elementId);

    if (element) {
        element.textContent = value;
    }
}


function getArrayResponse(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.items)) return data.items;
    return [];
}


async function apiRequest(endpoint, options = {}) {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers: {
            "Accept": "application/json",
            ...(options.body ? { "Content-Type": "application/json" } : {}),
            ...options.headers
        }
    });

    if (!response.ok) {
        let message = `API request failed: ${response.status}`;

        try {
            const errorData = await response.json();

            if (typeof errorData.detail === "string") {
                message = errorData.detail;
            } else if (Array.isArray(errorData.detail)) {
                message = errorData.detail
                    .map((item) => item.msg || JSON.stringify(item))
                    .join("；");
            }
        } catch (error) {
            console.error("Unable to read API error:", error);
        }

        throw new Error(message);
    }

    if (response.status === 204) return null;

    return await response.json();
}


async function fetchStatistics(endpoint, targetDate) {
    return await apiRequest(
        `${endpoint}?target_date=${encodeURIComponent(targetDate)}`
    );
}


function showMessage(elementId, message, type = "") {
    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = message;
    element.className = "form-message";

    if (type) element.classList.add(type);
}


function formatDate(value) {
    if (!value) return "日期未記錄";

    const parts = String(value).substring(0, 10).split("-");

    if (parts.length !== 3) return value;

    return `${parts[0]}/${parts[1]}/${parts[2]}`;
}


/*
 * Format date and time using the 24-hour clock.
 * This avoids depending on browser or operating system locale settings.
 */
function formatDateTime(value) {
    if (!value) return "時間未記錄";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return value;

    const year = date.getFullYear();
    const month = padTimeNumber(date.getMonth() + 1);
    const day = padTimeNumber(date.getDate());
    const hours = padTimeNumber(date.getHours());
    const minutes = padTimeNumber(date.getMinutes());

    return `${year}/${month}/${day} ${hours}:${minutes}`;
}


/*
 * Validate a time string in 24-hour HH:mm format.
 */
function isValidTimeInput(value) {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)) {
        return false;
    }

    const [hours, minutes] = value.split(":").map(Number);

    return (
        hours >= 0 &&
        hours <= 23 &&
        minutes >= 0 &&
        minutes <= 59
    );
}


/*
 * Validate a sleep date-time input.
 *
 * Supported formats:
 * YYYY-MM-DDTHH:mm
 * YYYY-MM-DD HH:mm
 *
 * The function also checks whether the date actually exists.
 */
function parseDateTimeInput(value) {
    const normalizedValue = String(value).trim().replace("T", " ");

    const match = normalizedValue.match(
        /^(\d{4})-(\d{2})-(\d{2}) ([01]\d|2[0-3]):([0-5]\d)$/
    );

    if (!match) return null;

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hours = Number(match[4]);
    const minutes = Number(match[5]);

    const date = new Date(
        year,
        month - 1,
        day,
        hours,
        minutes,
        0,
        0
    );

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day ||
        date.getHours() !== hours ||
        date.getMinutes() !== minutes
    ) {
        return null;
    }

    return date;
}


/*
 * Convert a sleep date-time value into the backend format:
 *
 * YYYY-MM-DD HH:mm
 * ->
 * YYYY-MM-DDTHH:mm:00
 */
function toApiDateTime(value) {
    const normalizedValue = String(value)
        .trim()
        .replace(" ", "T");

    return `${normalizedValue}:00`;
}


/*
 * Convert an API date-time value into:
 * YYYY-MM-DDTHH:mm
 *
 * This format is used when filling date and time input fields.
 */
function formatDateTimeInput(value) {
    if (!value) return "";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return String(value)
            .substring(0, 16)
            .replace(" ", "T");
    }

    const year = date.getFullYear();
    const month = padTimeNumber(date.getMonth() + 1);
    const day = padTimeNumber(date.getDate());
    const hours = padTimeNumber(date.getHours());
    const minutes = padTimeNumber(date.getMinutes());

    return `${year}-${month}-${day}T${hours}:${minutes}`;
}


function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;

    return element;
}


function createActionButton(text, className, callback) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = className;
    button.textContent = text;
    button.addEventListener("click", callback);

    return button;
}


/* ========================================
   24-HOUR TIME PICKERS
======================================== */

/*
 * Populate hour and minute options.
 *
 * Hours: 00-23
 * Minutes: 00-59
 */
function populateTimePickerOptions(hourSelect, minuteSelect) {
    if (!hourSelect || !minuteSelect) return;

    hourSelect.replaceChildren();
    minuteSelect.replaceChildren();

    for (let hour = 0; hour < 24; hour++) {
        const option = document.createElement("option");

        option.value = padTimeNumber(hour);
        option.textContent = padTimeNumber(hour);

        hourSelect.appendChild(option);
    }

    for (let minute = 0; minute < 60; minute++) {
        const option = document.createElement("option");

        option.value = padTimeNumber(minute);
        option.textContent = padTimeNumber(minute);

        minuteSelect.appendChild(option);
    }
}


/*
 * Synchronize the time picker with the text input value.
 */
function syncTimePickerSelection(input, hourSelect, minuteSelect) {
    if (!input || !hourSelect || !minuteSelect) return;

    const value = input.value.trim();

    if (!isValidTimeInput(value)) return;

    const [hour, minute] = value.split(":");

    hourSelect.value = hour;
    minuteSelect.value = minute;
}


/*
 * Initialize a single 24-hour time picker.
 *
 * Users can:
 * 1. Enter a time directly in HH:mm format.
 * 2. Select hours and minutes from the picker.
 * 3. Apply the selected time to the text input.
 */
function initialize24HourPicker(config) {
    const input = document.getElementById(config.inputId);
    const picker = document.getElementById(config.pickerId);
    const hourSelect = document.getElementById(config.hourSelectId);
    const minuteSelect = document.getElementById(config.minuteSelectId);
    const applyButton = document.getElementById(config.applyButtonId);

    if (
        !input ||
        !picker ||
        !hourSelect ||
        !minuteSelect ||
        !applyButton
    ) {
        return;
    }

    populateTimePickerOptions(hourSelect, minuteSelect);

    syncTimePickerSelection(input, hourSelect, minuteSelect);

    /*
     * Synchronize the picker with the current input when it opens.
     */
    picker.addEventListener("toggle", () => {
        if (picker.open) {
            syncTimePickerSelection(
                input,
                hourSelect,
                minuteSelect
            );
        }
    });

    /*
     * Synchronize picker options when the user types a time.
     */
    input.addEventListener("input", () => {
        syncTimePickerSelection(
            input,
            hourSelect,
            minuteSelect
        );
    });

    /*
     * Apply the selected time to the text input.
     */
    applyButton.addEventListener("click", () => {
        const hour = hourSelect.value;
        const minute = minuteSelect.value;

        const selectedTime = `${hour}:${minute}`;

        if (!isValidTimeInput(selectedTime)) {
            return;
        }

        input.value = selectedTime;

        input.dispatchEvent(
            new Event("input", { bubbles: true })
        );

        input.dispatchEvent(
            new Event("change", { bubbles: true })
        );

        picker.open = false;
    });
}


/*
 * Initialize all 24-hour time pickers.
 */
function initialize24HourPickers() {
    initialize24HourPicker({
        inputId: "event-time",
        pickerId: "event-time-picker",
        hourSelectId: "event-time-hour",
        minuteSelectId: "event-time-minute",
        applyButtonId: "event-time-apply"
    });

    initialize24HourPicker({
        inputId: "sleep-start-time",
        pickerId: "sleep-start-picker",
        hourSelectId: "sleep-start-hour",
        minuteSelectId: "sleep-start-minute",
        applyButtonId: "sleep-start-apply"
    });

    initialize24HourPicker({
        inputId: "sleep-end-time",
        pickerId: "sleep-end-picker",
        hourSelectId: "sleep-end-hour",
        minuteSelectId: "sleep-end-minute",
        applyButtonId: "sleep-end-apply"
    });
}


/* ========================================
   SLEEP DATE & TIME SYNCHRONIZATION
======================================== */

/*
 * Synchronize visible date and time inputs with hidden inputs.
 *
 * Example:
 * sleep-start-date = 2026-12-16
 * sleep-start-time = 23:30
 *
 * sleep-start = 2026-12-16 23:30
 *
 * The hidden input IDs remain unchanged,
 * so no backend API changes are required.
 */
function syncSleepDateTimeFields() {
    const fields = [
        {
            prefix: "sleep-start",
            hiddenId: "sleep-start"
        },
        {
            prefix: "sleep-end",
            hiddenId: "sleep-end"
        }
    ];

    fields.forEach((field) => {
        const dateInput = document.getElementById(
            `${field.prefix}-date`
        );

        const timeInput = document.getElementById(
            `${field.prefix}-time`
        );

        const hiddenInput = document.getElementById(
            field.hiddenId
        );

        if (!dateInput || !timeInput || !hiddenInput) return;

        const date = dateInput.value;
        const time = timeInput.value.trim();

        if (date && isValidTimeInput(time)) {
            hiddenInput.value = `${date} ${time}`;
        } else {
            hiddenInput.value = "";
        }
    });
}


/*
 * Set a sleep date and time input pair.
 *
 * prefix:
 * sleep-start or sleep-end
 */
function setSleepDateTimeControls(prefix, value) {
    const dateInput = document.getElementById(`${prefix}-date`);
    const timeInput = document.getElementById(`${prefix}-time`);

    if (!dateInput || !timeInput) return;

    const formattedValue = formatDateTimeInput(value);

    if (!formattedValue) {
        dateInput.value = "";
        timeInput.value = "";
        syncSleepDateTimeFields();
        return;
    }

    const [date, time] = formattedValue.split("T");

    dateInput.value = date || "";
    timeInput.value = time || "";

    syncSleepDateTimeFields();

    timeInput.dispatchEvent(
        new Event("input", { bubbles: true })
    );
}


/*
 * Initialize sleep date and time inputs.
 *
 * The default sleep start time is eight hours before the current time.
 * The default sleep end time is the current time.
 */
function initializeSleepDateTime() {
    const now = new Date();

    const sleepStart = new Date(now);
    sleepStart.setHours(sleepStart.getHours() - 8);

    const startDateInput = document.getElementById("sleep-start-date");
    const startTimeInput = document.getElementById("sleep-start-time");

    const endDateInput = document.getElementById("sleep-end-date");
    const endTimeInput = document.getElementById("sleep-end-time");

    if (startDateInput) {
        startDateInput.value = getLocalDateString(sleepStart);
    }

    if (startTimeInput) {
        startTimeInput.value =
            `${padTimeNumber(sleepStart.getHours())}:` +
            `${padTimeNumber(sleepStart.getMinutes())}`;
    }

    if (endDateInput) {
        endDateInput.value = getLocalDateString(now);
    }

    if (endTimeInput) {
        endTimeInput.value =
            `${padTimeNumber(now.getHours())}:` +
            `${padTimeNumber(now.getMinutes())}`;
    }

    syncSleepDateTimeFields();
}


/* ========================================
   SIDEBAR NAVIGATION
======================================== */

function initializeNavigation() {
    const navigationItems = document.querySelectorAll(".nav-item");
    const pageTitle = document.getElementById("page-title");

    const pageSettings = {
        dashboard: {
            elementId: "dashboard-page",
            title: "首頁儀表板"
        },
        events: {
            elementId: "events-page",
            title: "日常事件"
        },
        review: {
            elementId: "review-page",
            title: "日間回顧"
        },
        dreams: {
            elementId: "dreams-page",
            title: "夢境紀錄"
        },
        sleep: {
            elementId: "sleep-page",
            title: "睡眠紀錄"
        },
        "daily-statistics": {
            elementId: "daily-statistics-page",
            title: "每日統計"
        },
        statistics: {
            elementId: "statistics-page",
            title: "長期統計"
        }
    };

    navigationItems.forEach((item) => {
        item.addEventListener("click", (event) => {
            event.preventDefault();

            const page = item.dataset.page;
            const settings = pageSettings[page];

            if (!settings) return;

            const targetPage = document.getElementById(settings.elementId);

            if (!targetPage) {
                console.warn(`Page element not found: ${settings.elementId}`);
                return;
            }

            document.querySelectorAll(".page-content").forEach((section) => {
                section.hidden = true;
            });

            targetPage.hidden = false;

            navigationItems.forEach((navItem) => {
                navItem.classList.remove("active");
            });

            item.classList.add("active");

            if (pageTitle) {
                pageTitle.textContent = settings.title;
            }

            if (page === "dashboard") {
                loadDashboardData();
            }

            if (page === "events") {
                loadAvailableEmotions();
                loadEventRecords();
            }

            if (page === "review") {
                loadAvailableEmotions();
                loadReviewRecords();

                const reviewDate = document.getElementById("review-date");

                if (reviewDate?.value) {
                    loadReviewAnalysis(reviewDate.value);
                }
            }

            if (page === "dreams") {
                loadAvailableEmotions();
                loadSleepOptions();
                loadDreamRecords();
            }

            if (page === "sleep") {
                loadSleepRecords();
            }

            if (page === "daily-statistics") {
                loadDailyStatistics();
            }

            if (page === "statistics") {
                loadLongTermStatistics();
            }
        });
    });
}


/* ========================================
   DASHBOARD
======================================== */

async function loadDashboardData() {
    const targetDate = getLocalDateString();

    const results = await Promise.allSettled([
        fetchStatistics("/statistics/emotions/daily", targetDate),
        fetchStatistics("/statistics/sleep/daily", targetDate),
        fetchStatistics("/statistics/dreams/daily", targetDate)
    ]);

    if (results[0].status === "fulfilled") {
        updateEmotionOverview(results[0].value);
    } else {
        console.error("Emotion statistics error:", results[0].reason);
        setElementText("main-emotion", "載入失敗");
        setElementText("event-count", "--");
    }

    if (results[1].status === "fulfilled") {
        updateSleepOverview(results[1].value);
    } else {
        console.error("Sleep statistics error:", results[1].reason);
        setElementText("sleep-duration", "--");
    }

    if (results[2].status === "fulfilled") {
        updateDreamOverview(results[2].value);
    } else {
        console.error("Dream statistics error:", results[2].reason);
        setElementText("dream-count", "--");
    }

    await loadEmotionTrend();
}


function updateEmotionOverview(data) {
    const emotionElement = document.getElementById("main-emotion");

    if (emotionElement) {
        const mainEmotion = data?.main_emotion;

        if (mainEmotion === null || mainEmotion === undefined) {
            emotionElement.textContent = "尚無資料";
        } else if (typeof mainEmotion === "string") {
            emotionElement.textContent = mainEmotion;
        } else {
            emotionElement.textContent =
                mainEmotion.name ||
                mainEmotion.emotion_name ||
                "尚無資料";
        }
    }

    setElementText("event-count", data?.event_count ?? 0);
}


function updateSleepOverview(data) {
    const duration = data?.total_sleep_duration;

    if (duration === null || duration === undefined) {
        setElementText("sleep-duration", "--");
        return;
    }

    const hours = Number(duration);

    if (!Number.isFinite(hours)) {
        setElementText("sleep-duration", "--");
        return;
    }

    setElementText("sleep-duration", `${hours} 小時`);
}


function updateDreamOverview(data) {
    setElementText("dream-count", data?.dream_count ?? 0);
}


function getRecentSevenDates() {
    const dates = [];
    const today = new Date();

    today.setHours(0, 0, 0, 0);

    for (let offset = 6; offset >= 0; offset--) {
        const date = new Date(today);
        date.setDate(today.getDate() - offset);
        dates.push(getLocalDateString(date));
    }

    return dates;
}


async function loadEmotionTrend() {
    if (!emotionChart) return;

    const dates = getRecentSevenDates();

    const results = await Promise.allSettled(
        dates.map((date) =>
            fetchStatistics("/statistics/emotions/daily", date)
        )
    );

    const labels = [];
    const sentimentScores = [];

    results.forEach((result, index) => {
        const date = dates[index];

        labels.push(date.substring(5).replace("-", "/"));

        if (result.status === "fulfilled") {
            const sentiment = result.value?.final_sentiment;

            sentimentScores.push(
                sentiment === null ||
                sentiment === undefined ||
                sentiment === "" ||
                !Number.isFinite(Number(sentiment))
                    ? null
                    : Number(sentiment)
            );
        } else {
            console.error(`Emotion trend error (${date}):`, result.reason);
            sentimentScores.push(null);
        }
    });

    emotionChart.data.labels = labels;
    emotionChart.data.datasets[0].data = sentimentScores;
    emotionChart.update();

    const hasValidData = sentimentScores.some(
        (score) => score !== null
    );

    const emptyMessage = document.getElementById("chart-empty");

    if (emptyMessage) {
        emptyMessage.style.display = hasValidData ? "none" : "block";
    }
}


function initializeEmotionChart() {
    const chartCanvas = document.getElementById("emotion-chart");
    const emptyMessage = document.getElementById("chart-empty");

    if (!chartCanvas || typeof Chart === "undefined") return;

    const emotionZonePlugin = {
        id: "emotionZones",

        beforeDraw(chart) {
            const { ctx, chartArea, scales } = chart;

            if (!chartArea || !scales.y) return;

            const { left, right, top, bottom } = chartArea;
            const zeroY = scales.y.getPixelForValue(0);

            ctx.save();

            ctx.fillStyle = "rgba(105, 190, 135, 0.08)";
            ctx.fillRect(left, top, right - left, zeroY - top);

            ctx.fillStyle = "rgba(220, 110, 110, 0.08)";
            ctx.fillRect(left, zeroY, right - left, bottom - zeroY);

            ctx.beginPath();
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = "rgba(110, 110, 110, 0.55)";
            ctx.lineWidth = 1;
            ctx.moveTo(left, zeroY);
            ctx.lineTo(right, zeroY);
            ctx.stroke();

            ctx.restore();
        }
    };

    emotionChart = new Chart(chartCanvas.getContext("2d"), {
        type: "line",
        plugins: [emotionZonePlugin],

        data: {
            labels: [],
            datasets: [
                {
                    label: "每日情緒分數",
                    data: [],
                    borderColor: "#8064B5",
                    backgroundColor: "rgba(128, 100, 181, 0.12)",
                    borderWidth: 3,
                    tension: 0.35,
                    fill: true,
                    pointRadius: 5,
                    pointBackgroundColor: "#8064B5",
                    pointBorderColor: "#FFFFFF",
                    pointBorderWidth: 2,
                    pointHoverRadius: 7,
                    spanGaps: false
                }
            ]
        },

        options: {
            responsive: true,
            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    enabled: true,
                    callbacks: {
                        label(context) {
                            const value = context.parsed.y;

                            return value === null
                                ? "尚無情緒紀錄"
                                : `情緒分數：${value.toFixed(2)}`;
                        }
                    }
                }
            },

            scales: {
                y: {
                    min: -1,
                    max: 1,
                    ticks: {
                        stepSize: 0.5
                    },
                    title: {
                        display: true,
                        text: "情緒分數"
                    }
                },

                x: {
                    title: {
                        display: true,
                        text: "日期"
                    }
                }
            }
        }
    });

    if (emptyMessage) {
        emptyMessage.style.display = "block";
    }
}


/* ========================================
   EMOTION DATA
======================================== */

async function loadAvailableEmotions() {
    const optionsContainer = document.getElementById("emotion-options");

    try {
        const data = await apiRequest("/emotions/");

        availableEmotions = getArrayResponse(data);

        renderEmotionOptions();
        renderSelectedEmotions();
        renderReviewEmotionOptions();

    } catch (error) {
        console.error("Unable to load emotions:", error);

        if (optionsContainer) {
            optionsContainer.textContent =
                "情緒選項載入失敗，請確認後端 API 是否正常。";
        }

        const eventsPage = document.getElementById("events-page");

        if (eventsPage && !eventsPage.hidden) {
            showEventMessage(
                "情緒選項載入失敗，請確認後端 API 是否正常。",
                "error"
            );
        } else {
            showReviewMessage(
                "情緒選項載入失敗，請確認後端 API 是否正常。",
                "error"
            );
        }
    }
}


/* ========================================
   DAILY EVENTS
======================================== */

function initializeEventDateTime() {
    const dateInput = document.getElementById("event-date");
    const timeInput = document.getElementById("event-time");

    const now = new Date();

    if (dateInput) {
        dateInput.value = getLocalDateString(now);
    }

    if (timeInput) {
        timeInput.value =
            `${padTimeNumber(now.getHours())}:` +
            `${padTimeNumber(now.getMinutes())}`;
    }
}


function initializeEventForm() {
    const form = document.getElementById("event-form");

    if (!form) return;

    form.addEventListener("submit", handleEventSubmit);

    form.addEventListener("reset", () => {
        selectedEmotions.clear();
        editingEventId = null;

        window.setTimeout(() => {
            renderEmotionOptions();
            renderSelectedEmotions();
            initializeEventDateTime();
            updateEventFormMode();

            if (preserveEventMessageOnReset) {
                preserveEventMessageOnReset = false;
            } else {
                showEventMessage("");
            }
        }, 0);
    });
}


function updateEventFormMode() {
    const form = document.getElementById("event-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (submitButton) {
        submitButton.textContent = editingEventId === null
            ? "儲存事件"
            : "更新事件";
    }
}


function initializeEventEmotionSelection() {
    renderEmotionOptions();
    renderSelectedEmotions();

    const optionsContainer = document.getElementById("emotion-options");

    if (!optionsContainer) return;

    optionsContainer.addEventListener("click", (event) => {
        const button = event.target.closest(".emotion-option");

        if (!button) return;

        const emotionId = Number(button.dataset.emotionId);

        if (selectedEmotions.has(emotionId)) {
            selectedEmotions.delete(emotionId);
        } else {
            selectedEmotions.set(emotionId, 5);
        }

        renderEmotionOptions();
        renderSelectedEmotions();
    });
}


function renderEmotionOptions() {
    const container = document.getElementById("emotion-options");

    if (!container) return;

    container.replaceChildren();

    if (availableEmotions.length === 0) {
        const message = createElement(
            "p",
            "form-hint",
            "目前沒有可選擇的情緒，請先建立情緒資料。"
        );

        container.appendChild(message);
        return;
    }

    availableEmotions.forEach((emotion) => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "emotion-option";
        button.dataset.emotionId = emotion.id;
        button.textContent = emotion.name;

        const isSelected = selectedEmotions.has(Number(emotion.id));

        if (isSelected) button.classList.add("selected");

        button.setAttribute("aria-pressed", String(isSelected));
        container.appendChild(button);
    });
}


function renderSelectedEmotions() {
    const container = document.getElementById("selected-emotions");

    if (!container) return;

    container.replaceChildren();

    if (selectedEmotions.size === 0) {
        container.appendChild(
            createElement("p", "form-hint", "尚未選擇情緒")
        );
        return;
    }

    selectedEmotions.forEach((intensity, emotionId) => {
        const emotion = availableEmotions.find(
            (item) => Number(item.id) === Number(emotionId)
        );

        if (!emotion) return;

        const item = createElement("div", "selected-emotion-item");

        const name = createElement(
            "span",
            "selected-emotion-name",
            emotion.name
        );

        const intensityLabel = createElement("label", "", "情緒強度");

        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = "0";
        slider.max = "10";
        slider.step = "1";
        slider.value = String(intensity);
        slider.setAttribute("aria-label", `${emotion.name}的情緒強度`);

        const value = createElement(
            "span",
            "intensity-value",
            `${intensity}/10`
        );

        slider.addEventListener("input", () => {
            const newIntensity = Number(slider.value);

            selectedEmotions.set(emotionId, newIntensity);
            value.textContent = `${newIntensity}/10`;
        });

        item.append(name, intensityLabel, slider, value);
        container.appendChild(item);
    });
}


async function handleEventSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("event-form");
    const submitButton = form.querySelector('button[type="submit"]');

    const eventDate = document.getElementById("event-date").value;
    const eventTime = document.getElementById("event-time").value.trim();
    const title = document.getElementById("event-title").value.trim();
    const description = document.getElementById("event-description").value.trim();

    if (!eventDate || !eventTime || !title) {
        showEventMessage("請填寫事件日期、時間與標題。", "error");
        return;
    }

    if (!isValidTimeInput(eventTime)) {
        showEventMessage(
            "事件時間格式不正確，請使用 24 小時制 HH:mm，例如 23:30。",
            "error"
        );
        return;
    }

    if (selectedEmotions.size === 0) {
        showEventMessage("請至少選擇一種情緒。", "error");
        return;
    }

    const payload = {
        event_time: `${eventDate}T${eventTime}:00`,
        title,
        description: description || null,
        emotions: Array.from(selectedEmotions.entries()).map(
            ([emotionId, intensity]) => ({
                emotion_id: emotionId,
                intensity
            })
        )
    };

    const isEditing = editingEventId !== null;
    const endpoint = isEditing
        ? `/daily-events/${editingEventId}`
        : "/daily-events/";

    submitButton.disabled = true;
    submitButton.textContent = isEditing ? "更新中..." : "儲存中...";

    try {
        await apiRequest(endpoint, {
            method: isEditing ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        preserveEventMessageOnReset = true;
        form.reset();

        showEventMessage(
            isEditing ? "事件已成功更新！" : "事件已成功儲存！",
            "success"
        );

        await loadEventRecords();
        await loadDashboardData();

        const reviewDate = document.getElementById("review-date");

        if (reviewDate?.value) {
            await loadReviewAnalysis(reviewDate.value);
        }

    } catch (error) {
        console.error("Unable to save event:", error);

        showEventMessage(
            `${isEditing ? "更新" : "儲存"}失敗：${error.message}`,
            "error"
        );
    } finally {
        submitButton.disabled = false;
        updateEventFormMode();
    }
}


function showEventMessage(message, type = "") {
    showMessage("event-form-message", message, type);
}


/* ========================================
   EVENT RECORDS
======================================== */

async function loadEventRecords() {
    const container = document.getElementById("event-list");

    if (!container) return;

    container.textContent = "正在載入事件紀錄...";

    try {
        const data = await apiRequest("/daily-events/");
        renderEventRecords(getArrayResponse(data));
    } catch (error) {
        console.error("Unable to load event records:", error);
        container.textContent =
            "事件紀錄載入失敗，請確認後端 API 是否正常。";
    }
}


function hasValidSentimentScore(score) {
    return (
        score !== null &&
        score !== undefined &&
        score !== "" &&
        Number.isFinite(Number(score))
    );
}


function getEventSentimentInterpretation(score) {
    if (!hasValidSentimentScore(score)) {
        return { label: "尚無法計算", className: "unavailable" };
    }

    const value = Number(score);

    if (value > 0.3) {
        return { label: "正向", className: "positive" };
    }

    if (value > 0.1) {
        return { label: "偏正向", className: "slightly-positive" };
    }

    if (value >= -0.1) {
        return { label: "中性", className: "neutral" };
    }

    if (value >= -0.3) {
        return { label: "偏負向", className: "slightly-negative" };
    }

    return { label: "負向", className: "negative" };
}


function renderEventSentiment(event) {
    const container = createElement("div", "event-card-sentiment");

    const label = createElement(
        "span",
        "event-sentiment-label",
        "事件正負向"
    );

    const scoreElement = createElement("span", "event-sentiment-score");

    const interpretationElement = createElement(
        "span",
        "event-sentiment-interpretation"
    );

    const score = event.sentiment_score;
    const interpretation = getEventSentimentInterpretation(score);

    interpretationElement.classList.add(interpretation.className);
    interpretationElement.textContent = interpretation.label;

    if (!hasValidSentimentScore(score)) {
        scoreElement.textContent = "--";
    } else {
        const numericScore = Number(score);

        scoreElement.textContent =
            `${numericScore > 0 ? "+" : ""}${numericScore.toFixed(3)}`;
    }

    container.append(label, scoreElement, interpretationElement);

    return container;
}


function renderEventRecords(events) {
    const container = document.getElementById("event-list");
    const countElement = document.getElementById("event-list-count");

    if (!container) return;

    container.replaceChildren();

    if (countElement) {
        countElement.textContent = `${events.length} 筆紀錄`;
    }

    if (events.length === 0) {
        container.appendChild(
            createElement("div", "empty-record", "尚無日常事件紀錄")
        );
        return;
    }

    const sortedEvents = [...events].sort(
        (a, b) => new Date(b.event_time) - new Date(a.event_time)
    );

    sortedEvents.forEach((event) => {
        const card = createElement("article", "event-card");

        const header = createElement("div", "event-card-header");

        const title = createElement(
            "h4",
            "",
            event.title || "未命名事件"
        );

        const time = createElement(
            "span",
            "event-card-time",
            formatDateTime(event.event_time)
        );

        header.append(title, time);
        card.appendChild(header);

        if (event.description) {
            card.appendChild(
                createElement(
                    "p",
                    "event-card-description",
                    event.description
                )
            );
        }

        const emotionContainer = createElement(
            "div",
            "event-card-emotions"
        );

        (event.emotions || []).forEach((record) => {
            const emotionName =
                record.emotion?.name ||
                record.emotion_name ||
                record.name ||
                "未知情緒";

            emotionContainer.appendChild(
                createElement(
                    "span",
                    "event-emotion-tag",
                    `${emotionName} · ${record.intensity}/10`
                )
            );
        });

        if (event.emotions?.length > 0) {
            card.appendChild(emotionContainer);
        }

        card.appendChild(renderEventSentiment(event));

        const actions = createElement("div", "event-card-actions");

        actions.append(
            createActionButton(
                "編輯",
                "event-edit-button",
                () => editDailyEvent(event)
            ),
            createActionButton(
                "刪除",
                "event-delete-button",
                (clickEvent) => deleteDailyEvent(
                    event.id,
                    clickEvent.currentTarget
                )
            )
        );

        card.appendChild(actions);
        container.appendChild(card);
    });
}




async function editDailyEvent(event) {
    const form = document.getElementById("event-form");

    if (!form) return;

    try {
        if (availableEmotions.length === 0) {
            await loadAvailableEmotions();
        }

        if (availableEmotions.length === 0) {
            showEventMessage("無法載入情緒選項，請稍後再試。", "error");
            return;
        }

        editingEventId = event.id;

        const eventDate = new Date(event.event_time);

        if (Number.isNaN(eventDate.getTime())) {
            throw new Error("事件時間格式不正確。");
        }

        document.getElementById("event-date").value =
            getLocalDateString(eventDate);

        document.getElementById("event-time").value =
            `${padTimeNumber(eventDate.getHours())}:` +
            `${padTimeNumber(eventDate.getMinutes())}`;

        document.getElementById("event-title").value = event.title || "";
        document.getElementById("event-description").value =
            event.description || "";

        selectedEmotions.clear();

        (event.emotions || []).forEach((record) => {
            selectedEmotions.set(
                Number(record.emotion_id),
                Number(record.intensity)
            );
        });

        renderEmotionOptions();
        renderSelectedEmotions();
        updateEventFormMode();

        showEventMessage(`正在編輯事件：${event.title}`, "success");

        form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Unable to edit event:", error);
        showEventMessage(`無法載入事件：${error.message}`, "error");
    }
}


async function deleteDailyEvent(eventId, button) {
    if (!window.confirm("確定要刪除這筆日常事件嗎？刪除後無法復原。")) {
        return;
    }

    button.disabled = true;
    button.textContent = "刪除中...";

    try {
        await apiRequest(`/daily-events/${eventId}`, {
            method: "DELETE"
        });

        if (editingEventId === eventId) {
            document.getElementById("event-form").reset();
        }

        await loadEventRecords();
        await loadDashboardData();

        const reviewDate = document.getElementById("review-date");

        if (reviewDate?.value) {
            await loadReviewAnalysis(reviewDate.value);
        }

        showEventMessage("事件已成功刪除。", "success");

    } catch (error) {
        console.error("Unable to delete event:", error);
        showEventMessage(`刪除失敗：${error.message}`, "error");

        button.disabled = false;
        button.textContent = "刪除";
    }
}


/* ========================================
   DAYTIME REVIEW
======================================== */

function initializeReviewDate() {
    const dateInput = document.getElementById("review-date");

    if (!dateInput) return;

    dateInput.value = getLocalDateString();

    dateInput.addEventListener("change", () => {
        if (dateInput.value) {
            loadReviewAnalysis(dateInput.value);
        }
    });
}


function initializeReviewForm() {
    const form = document.getElementById("review-form");

    if (!form) return;

    form.addEventListener("submit", handleReviewSubmit);

    form.addEventListener("reset", () => {
        editingReviewId = null;

        window.setTimeout(() => {
            const reviewDate = document.getElementById("review-date");

            if (reviewDate && !reviewDate.value) {
                reviewDate.value = getLocalDateString();
            }

            updateReviewFormMode();
            updateReviewSliderValues();

            if (preserveReviewMessageOnReset) {
                preserveReviewMessageOnReset = false;
            } else {
                showReviewMessage("");
            }

            if (reviewDate?.value) {
                loadReviewAnalysis(reviewDate.value);
            }
        }, 0);
    });
}


function initializeReviewSliders() {
    const intensitySlider = document.getElementById("review-intensity");

    if (intensitySlider) {
        intensitySlider.addEventListener("input", updateReviewSliderValues);
    }

    updateReviewSliderValues();
}


function updateReviewSliderValues() {
    const intensitySlider = document.getElementById("review-intensity");
    const intensityValue = document.getElementById("review-intensity-value");

    if (intensitySlider && intensityValue) {
        intensityValue.textContent = `${intensitySlider.value}/10`;
    }
}


function renderReviewEmotionOptions() {
    const select = document.getElementById("review-main-emotion");

    if (!select) return;

    const previousValue = select.value;

    select.replaceChildren();

    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "請選擇本日主要情緒";
    select.appendChild(placeholder);

    availableEmotions.forEach((emotion) => {
        const option = document.createElement("option");

        option.value = emotion.id;
        option.textContent = emotion.name;

        select.appendChild(option);
    });

    if (
        previousValue &&
        availableEmotions.some(
            (emotion) => String(emotion.id) === previousValue
        )
    ) {
        select.value = previousValue;
    }
}


async function handleReviewSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("review-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (!submitButton) return;

    const reviewDate = document.getElementById("review-date").value;
    const mainEmotionId = document.getElementById("review-main-emotion").value;
    const intensity = Number(document.getElementById("review-intensity").value);
    const notes = document.getElementById("review-notes").value.trim();

    if (!reviewDate || !mainEmotionId) {
        showReviewMessage("請選擇日期及本日主要情緒。", "error");
        return;
    }

    const payload = {
        review_date: reviewDate,
        main_emotion_id: Number(mainEmotionId),
        intensity,
        notes: notes || null
    };

    const isEditing = editingReviewId !== null;
    const endpoint = isEditing
        ? `/daytime-reviews/${editingReviewId}`
        : "/daytime-reviews/";

    submitButton.disabled = true;
    submitButton.textContent = isEditing ? "更新中..." : "儲存中...";

    try {
        await apiRequest(endpoint, {
            method: isEditing ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        editingReviewId = null;
        preserveReviewMessageOnReset = true;
        form.reset();

        const reviewDateInput = document.getElementById("review-date");

        if (reviewDateInput) {
            reviewDateInput.value = reviewDate;
        }

        showReviewMessage(
            isEditing ? "日間回顧已成功更新！" : "日間回顧已成功儲存！",
            "success"
        );

        await loadReviewRecords();
        await loadDashboardData();
        await loadReviewAnalysis(reviewDate);

    } catch (error) {
        console.error("Unable to save daytime review:", error);

        showReviewMessage(
            `${isEditing ? "更新" : "儲存"}失敗：${error.message}`,
            "error"
        );
    } finally {
        submitButton.disabled = false;
        updateReviewFormMode();
    }
}


function updateReviewFormMode() {
    const form = document.getElementById("review-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (submitButton) {
        submitButton.textContent = editingReviewId === null
            ? "儲存回顧"
            : "更新回顧";
    }
}


function showReviewMessage(message, type = "") {
    showMessage("review-form-message", message, type);
}


async function loadReviewRecords() {
    const container = document.getElementById("review-list");

    if (!container) return;

    container.textContent = "正在載入日間回顧紀錄...";

    try {
        const data = await apiRequest("/daytime-reviews/");
        renderReviewRecords(getArrayResponse(data));
    } catch (error) {
        console.error("Unable to load daytime reviews:", error);
        container.textContent =
            "日間回顧紀錄載入失敗，請確認後端 API 是否正常。";
    }
}


function renderReviewRecords(reviews) {
    const container = document.getElementById("review-list");
    const countElement = document.getElementById("review-list-count");

    if (!container) return;

    container.replaceChildren();

    if (countElement) {
        countElement.textContent = `${reviews.length} 筆紀錄`;
    }

    if (reviews.length === 0) {
        container.appendChild(
            createElement("div", "empty-record", "尚無日間回顧紀錄")
        );
        return;
    }

    const sortedReviews = [...reviews].sort((a, b) => {
        return String(b.review_date).localeCompare(String(a.review_date));
    });

    sortedReviews.forEach((review) => {
        const card = createElement("article", "review-card");
        const header = createElement("div", "review-card-header");

        const date = createElement(
            "h4",
            "",
            formatDate(review.review_date)
        );

        const emotion = createElement(
            "span",
            "review-main-emotion",
            review.main_emotion?.name ||
            review.main_emotion_name ||
            "未指定情緒"
        );

        header.append(date, emotion);
        card.appendChild(header);

        const details = createElement("div", "review-card-details");

        details.appendChild(
            createElement(
                "span",
                "",
                `主要情緒強度：${review.intensity}/10`
            )
        );

        card.appendChild(details);

        if (review.notes) {
            card.appendChild(
                createElement("p", "review-card-notes", review.notes)
            );
        }

        const actions = createElement("div", "review-card-actions");

        actions.append(
            createActionButton(
                "編輯",
                "event-edit-button",
                () => editDaytimeReview(review.id)
            ),
            createActionButton(
                "刪除",
                "event-delete-button",
                (clickEvent) => deleteDaytimeReview(
                    review.id,
                    clickEvent.currentTarget
                )
            )
        );

        card.appendChild(actions);
        container.appendChild(card);
    });
}


async function editDaytimeReview(reviewId) {
    const form = document.getElementById("review-form");

    if (!form) return;

    try {
        if (availableEmotions.length === 0) {
            await loadAvailableEmotions();
        }

        const review = await apiRequest(`/daytime-reviews/${reviewId}`);

        if (
            !availableEmotions.some(
                (emotion) => Number(emotion.id) === Number(review.main_emotion_id)
            )
        ) {
            throw new Error("找不到這筆回顧所使用的主要情緒。");
        }

        editingReviewId = review.id;

        document.getElementById("review-date").value =
            String(review.review_date).substring(0, 10);

        document.getElementById("review-main-emotion").value =
            String(review.main_emotion_id);

        document.getElementById("review-intensity").value =
            String(review.intensity);

        document.getElementById("review-notes").value =
            review.notes || "";

        updateReviewSliderValues();
        updateReviewFormMode();

        await loadReviewAnalysis(review.review_date);

        showReviewMessage(
            `正在編輯 ${formatDate(review.review_date)} 的回顧`,
            "success"
        );

        form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Unable to edit daytime review:", error);
        showReviewMessage(`無法載入回顧：${error.message}`, "error");
    }
}


async function deleteDaytimeReview(reviewId, button) {
    if (!window.confirm("確定要刪除這筆日間回顧嗎？刪除後無法復原。")) {
        return;
    }

    button.disabled = true;
    button.textContent = "刪除中...";

    try {
        await apiRequest(`/daytime-reviews/${reviewId}`, {
            method: "DELETE"
        });

        if (editingReviewId === reviewId) {
            document.getElementById("review-form").reset();
        }

        await loadReviewRecords();
        await loadDashboardData();

        const reviewDate = document.getElementById("review-date");

        if (reviewDate?.value) {
            await loadReviewAnalysis(reviewDate.value);
        }

        showReviewMessage("日間回顧已成功刪除。", "success");

    } catch (error) {
        console.error("Unable to delete daytime review:", error);
        showReviewMessage(`刪除失敗：${error.message}`, "error");

        button.disabled = false;
        button.textContent = "刪除";
    }
}


/* ========================================
   DAYTIME EMOTION ANALYSIS
======================================== */

async function loadReviewAnalysis(targetDate) {
    const sentimentElement = document.getElementById(
        "review-sentiment-result"
    );

    const descriptionElement = document.getElementById(
        "review-sentiment-description"
    );

    const summaryContainer = document.getElementById(
        "review-emotion-summary"
    );

    if (!sentimentElement || !summaryContainer || !targetDate) return;

    sentimentElement.textContent = "載入中...";

    if (descriptionElement) {
        descriptionElement.textContent = "正在計算本日整體情緒...";
    }

    summaryContainer.textContent = "正在載入情緒摘要...";

    try {
        const data = await fetchStatistics(
            "/statistics/emotions/daily",
            targetDate
        );

        updateReviewSentiment(data);
        renderReviewEmotionSummary(data.emotion_summary || []);

    } catch (error) {
        console.error("Unable to load review analysis:", error);

        sentimentElement.textContent = "--";

        if (descriptionElement) {
            descriptionElement.textContent =
                "情緒分析載入失敗，請確認後端 API 是否正常。";
        }

        summaryContainer.textContent =
            "情緒摘要載入失敗，請稍後再試。";
    }
}


function updateReviewSentiment(data) {
    const sentimentElement = document.getElementById(
        "review-sentiment-result"
    );

    const descriptionElement = document.getElementById(
        "review-sentiment-description"
    );

    if (!sentimentElement || !descriptionElement) return;

    const sentiment = data?.final_sentiment;

    if (!hasValidSentimentScore(sentiment)) {
        sentimentElement.textContent = "--";
        descriptionElement.textContent =
            "目前尚無足夠的情緒紀錄，無法計算本日整體情緒。";
        return;
    }

    const score = Number(sentiment);

    sentimentElement.textContent =
        `${score > 0 ? "+" : ""}${score.toFixed(2)}`;

    if (score > 0.3) {
        descriptionElement.textContent = "本日整體情緒偏向正面。";
    } else if (score < -0.3) {
        descriptionElement.textContent = "本日整體情緒偏向負面。";
    } else {
        descriptionElement.textContent = "本日整體情緒接近中性。";
    }
}


function renderReviewEmotionSummary(summary) {
    const container = document.getElementById("review-emotion-summary");

    if (!container) return;

    container.replaceChildren();

    if (!Array.isArray(summary) || summary.length === 0) {
        container.appendChild(
            createElement(
                "div",
                "empty-record",
                "本日尚無日常事件情緒紀錄。"
            )
        );
        return;
    }

    summary.forEach((item) => {
        const card = createElement(
            "article",
            "event-card review-emotion-summary-card"
        );

        const header = createElement("div", "event-card-header");

        const name = createElement(
            "h4",
            "",
            item.emotion_name || "未知情緒"
        );

        const count = createElement(
            "span",
            "event-card-time",
            `${item.count ?? 0} 筆紀錄`
        );

        header.append(name, count);
        card.appendChild(header);

        const details = createElement("div", "review-card-details");

        const average = Number(item.average_intensity);

        const averageIntensity = createElement(
            "span",
            "",
            `平均強度：${Number.isFinite(average) ? average.toFixed(1) : "--"}/10`
        );

        const sentimentScore = Number(item.sentiment_score);

        const sentiment = createElement(
            "span",
            "",
            `情緒正負向：${
                Number.isFinite(sentimentScore)
                    ? `${sentimentScore > 0 ? "+" : ""}${sentimentScore.toFixed(2)}`
                    : "--"
            }`
        );

        details.append(averageIntensity, sentiment);
        card.appendChild(details);

        container.appendChild(card);
    });
}


/* ========================================
   SLEEP RECORDS
======================================== */

function initializeSleepForm() {
    const form = document.getElementById("sleep-form");

    if (!form) return;

    form.addEventListener("submit", handleSleepSubmit);

    form.addEventListener("reset", () => {
        editingSleepId = null;

        window.setTimeout(() => {
            initializeSleepDateTime();
            updateSleepFormMode();
            updateSleepQualityValue();
            showSleepMessage("");
        }, 0);
    });

    const qualitySlider = document.getElementById("sleep-quality");

    if (qualitySlider) {
        qualitySlider.addEventListener("input", updateSleepQualityValue);
    }

    /* Synchronize visible date and time fields with hidden inputs. */
    [
        "sleep-start-date",
        "sleep-start-time",
        "sleep-end-date",
        "sleep-end-time"
    ].forEach((elementId) => {
        const input = document.getElementById(elementId);

        if (!input) return;

        input.addEventListener("input", syncSleepDateTimeFields);
        input.addEventListener("change", syncSleepDateTimeFields);
    });

    updateSleepQualityValue();
}


function updateSleepQualityValue() {
    const slider = document.getElementById("sleep-quality");
    const valueElement = document.getElementById("sleep-quality-value");

    if (slider && valueElement) {
        valueElement.textContent = `${slider.value}/10`;
    }
}


function updateSleepFormMode() {
    const form = document.getElementById("sleep-form");

    if (!form) return;

    const button = form.querySelector('button[type="submit"]');

    if (button) {
        button.textContent = editingSleepId === null
            ? "儲存睡眠紀錄"
            : "更新睡眠紀錄";
    }
}


function showSleepMessage(message, type = "") {
    showMessage("sleep-form-message", message, type);
}


async function handleSleepSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("sleep-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (!submitButton) return;

    /* Synchronize date and time fields before submission. */
    syncSleepDateTimeFields();

    const sleepStart = document.getElementById("sleep-start").value.trim();
    const sleepEnd = document.getElementById("sleep-end").value.trim();
    const qualityInput = document.getElementById("sleep-quality");
    const notes = document.getElementById("sleep-notes").value.trim();

    if (!sleepStart || !sleepEnd) {
        showSleepMessage("請填寫入睡時間及起床時間。", "error");
        return;
    }

    const startDate = parseDateTimeInput(sleepStart);
    const endDate = parseDateTimeInput(sleepEnd);

    if (!startDate || !endDate) {
        showSleepMessage(
            "日期時間格式不正確，請確認日期及時間是否有效。",
            "error"
        );
        return;
    }

    if (endDate <= startDate) {
        showSleepMessage("起床時間必須晚於入睡時間。", "error");
        return;
    }

    const payload = {
        sleep_start: toApiDateTime(sleepStart),
        sleep_end: toApiDateTime(sleepEnd),
        sleep_quality: qualityInput.value === ""
            ? null
            : Number(qualityInput.value),
        notes: notes || null
    };

    const isEditing = editingSleepId !== null;
    const endpoint = isEditing
        ? `/sleep-records/${editingSleepId}`
        : "/sleep-records/";

    submitButton.disabled = true;
    submitButton.textContent = isEditing ? "更新中..." : "儲存中...";

    try {
        await apiRequest(endpoint, {
            method: isEditing ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        editingSleepId = null;
        form.reset();

        showSleepMessage(
            isEditing ? "睡眠紀錄已成功更新！" : "睡眠紀錄已成功儲存！",
            "success"
        );

        await loadSleepRecords();
        await loadSleepOptions();
        await loadDashboardData();

    } catch (error) {
        console.error("Unable to save sleep record:", error);
        showSleepMessage(`儲存失敗：${error.message}`, "error");
    } finally {
        submitButton.disabled = false;
        updateSleepFormMode();
    }
}


async function loadSleepRecords() {
    const container = document.getElementById("sleep-list");

    if (!container) return;

    container.textContent = "正在載入睡眠紀錄...";

    try {
        const data = await apiRequest("/sleep-records/");
        renderSleepRecords(getArrayResponse(data));
    } catch (error) {
        console.error("Unable to load sleep records:", error);
        container.textContent =
            "睡眠紀錄載入失敗，請確認後端 API 是否正常。";
    }
}


function calculateSleepDuration(start, end) {
    const startDate = new Date(start);
    const endDate = new Date(end);

    const milliseconds = endDate - startDate;

    if (!Number.isFinite(milliseconds) || milliseconds <= 0) {
        return "--";
    }

    const totalMinutes = Math.round(milliseconds / 60000);
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;

    return `${hours} 小時 ${minutes} 分鐘`;
}


function renderSleepRecords(records) {
    const container = document.getElementById("sleep-list");
    const countElement = document.getElementById("sleep-list-count");

    if (!container) return;

    container.replaceChildren();

    if (countElement) {
        countElement.textContent = `${records.length} 筆紀錄`;
    }

    if (records.length === 0) {
        container.appendChild(
            createElement("div", "empty-record", "尚無睡眠紀錄")
        );
        return;
    }

    const sortedRecords = [...records].sort(
        (a, b) => new Date(b.sleep_start) - new Date(a.sleep_start)
    );

    sortedRecords.forEach((record) => {
        const card = createElement("article", "sleep-record-card");

        const header = createElement("div", "sleep-record-header");

        const info = document.createElement("div");

        const date = createElement(
            "div",
            "sleep-record-date",
            formatDate(record.sleep_start)
        );

        const duration = createElement(
            "div",
            "sleep-record-duration",
            calculateSleepDuration(record.sleep_start, record.sleep_end)
        );

        info.append(date, duration);
        header.appendChild(info);
        card.appendChild(header);

        const timeContainer = createElement("div", "sleep-record-time");

        const startItem = createElement("div", "sleep-time-item");

        startItem.append(
            createElement("span", "", "入睡時間"),
            createElement("strong", "", formatDateTime(record.sleep_start))
        );

        const endItem = createElement("div", "sleep-time-item");

        endItem.append(
            createElement("span", "", "起床時間"),
            createElement("strong", "", formatDateTime(record.sleep_end))
        );

        timeContainer.append(startItem, endItem);
        card.appendChild(timeContainer);

        if (record.sleep_quality !== null && record.sleep_quality !== undefined) {
            const quality = createElement("div", "sleep-quality-display");

            quality.append(
                document.createTextNode("睡眠品質"),
                createElement("strong", "", `${record.sleep_quality}/10`)
            );

            card.appendChild(quality);
        }

        if (record.notes) {
            card.appendChild(
                createElement("p", "sleep-record-notes", record.notes)
            );
        }

        const actions = createElement("div", "event-card-actions");

        actions.append(
            createActionButton(
                "編輯",
                "event-edit-button",
                () => editSleepRecord(record.id)
            ),
            createActionButton(
                "刪除",
                "event-delete-button",
                (clickEvent) => deleteSleepRecord(
                    record.id,
                    clickEvent.currentTarget
                )
            )
        );

        card.appendChild(actions);
        container.appendChild(card);
    });
}


async function editSleepRecord(sleepId) {
    const form = document.getElementById("sleep-form");

    if (!form) return;

    try {
        const record = await apiRequest(`/sleep-records/${sleepId}`);

        editingSleepId = record.id;

        /* Populate the visible date and time controls from the API values. */
        setSleepDateTimeControls(
            "sleep-start",
            record.sleep_start
        );

        setSleepDateTimeControls(
            "sleep-end",
            record.sleep_end
        );

        const qualityInput = document.getElementById("sleep-quality");

        qualityInput.value = record.sleep_quality ?? 0;

        document.getElementById("sleep-notes").value =
            record.notes || "";

        syncSleepDateTimeFields();

        updateSleepQualityValue();
        updateSleepFormMode();

        showSleepMessage("正在編輯睡眠紀錄。", "success");

        form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Unable to edit sleep record:", error);
        showSleepMessage(`無法載入睡眠紀錄：${error.message}`, "error");
    }
}


async function deleteSleepRecord(sleepId, button) {
    if (!window.confirm("確定要刪除這筆睡眠紀錄嗎？刪除後無法復原。")) {
        return;
    }

    button.disabled = true;
    button.textContent = "刪除中...";

    try {
        await apiRequest(`/sleep-records/${sleepId}`, {
            method: "DELETE"
        });

        if (editingSleepId === sleepId) {
            document.getElementById("sleep-form").reset();
        }

        await loadSleepRecords();
        await loadSleepOptions();
        await loadDashboardData();

        showSleepMessage("睡眠紀錄已成功刪除。", "success");

    } catch (error) {
        console.error("Unable to delete sleep record:", error);
        showSleepMessage(`刪除失敗：${error.message}`, "error");

        button.disabled = false;
        button.textContent = "刪除";
    }
}



/* ========================================
   DREAM RECORDS
======================================== */

function initializeDreamForm() {
    const form = document.getElementById("dream-form");

    if (!form) return;

    const dateInput = document.getElementById("dream-date");

    if (dateInput && !dateInput.value) {
        dateInput.value = getLocalDateString();
    }

    form.addEventListener("submit", handleDreamSubmit);

    form.addEventListener("reset", () => {
        editingDreamId = null;
        dreamSegments = [];

        window.setTimeout(() => {
            if (dateInput && !dateInput.value) {
                dateInput.value = getLocalDateString();
            }

            renderDreamSegments();
            updateDreamFormMode();
            showDreamMessage("");
        }, 0);
    });

    const addButton = document.getElementById("add-dream-segment");

    if (addButton) {
        addButton.addEventListener("click", addDreamSegment);
    }

    renderDreamSegments();
}


function showDreamMessage(message, type = "") {
    showMessage("dream-form-message", message, type);
}


function updateDreamFormMode() {
    const form = document.getElementById("dream-form");

    if (!form) return;

    const button = form.querySelector('button[type="submit"]');

    if (button) {
        button.textContent = editingDreamId === null
            ? "儲存夢境"
            : "更新夢境";
    }
}


/* ========================================
   DREAM SEGMENTS
======================================== */

function addDreamSegment(segment = null) {
    const nextOrder = dreamSegments.length + 1;

    // Read legacy API fields when loading older records.
    const segmentContent =
        segment?.content ??
        segment?.confirmed_content ??
        segment?.ai_content ??
        "";

    dreamSegments.push({
        segment_order: segment?.segment_order ?? nextOrder,
        content: segmentContent,
        emotions: (segment?.emotions || []).map((item) => ({
            emotion_id: Number(item.emotion_id),
            intensity: Number(item.intensity)
        }))
    });

    renderDreamSegments();
}


function removeDreamSegment(index) {
    if (index < 0 || index >= dreamSegments.length) return;

    dreamSegments.splice(index, 1);

    dreamSegments.forEach((segment, i) => {
        segment.segment_order = i + 1;
    });

    renderDreamSegments();
}


function renderDreamSegments() {
    const container = document.getElementById("dream-segments-container");
    const emptyMessage = document.getElementById("dream-segments-empty");

    if (!container) return;

    container.replaceChildren();

    if (emptyMessage) {
        emptyMessage.hidden = dreamSegments.length > 0;
        container.appendChild(emptyMessage);
    }

    dreamSegments.forEach((segment, index) => {
        const card = createElement("div", "dream-segment-card");

        /* Segment header */
        const header = createElement("div", "dream-segment-header");

        header.appendChild(
            createElement("h4", "", `夢境片段 ${index + 1}`)
        );

        const removeButton = createActionButton(
            "移除此片段",
            "event-delete-button",
            () => removeDreamSegment(index)
        );

        header.appendChild(removeButton);
        card.appendChild(header);

        /* Segment content */
        const contentGroup = createElement("div", "form-group");

        contentGroup.appendChild(
            createElement("label", "", "夢境片段內容")
        );

        const contentInput = document.createElement("textarea");

        contentInput.value = segment.content || "";
        contentInput.placeholder = "描述這個夢境片段的內容...";
        contentInput.rows = 3;

        contentInput.addEventListener("input", () => {
            segment.content = contentInput.value;
        });

        contentGroup.appendChild(contentInput);
        card.appendChild(contentGroup);

        /* Segment emotions */
        const emotionSection = createElement(
            "div",
            "dream-segment-emotions"
        );

        emotionSection.appendChild(
            createElement("h5", "", "片段情緒")
        );

        const emotionList = createElement("div", "dream-emotion-list");

        availableEmotions.forEach((emotion) => {
            const emotionId = Number(emotion.id);

            const selected = segment.emotions.find(
                (item) => Number(item.emotion_id) === emotionId
            );

            const row = createElement("div", "dream-emotion-item");

            const checkbox = document.createElement("input");
            checkbox.type = "checkbox";
            checkbox.checked = Boolean(selected);

            const label = createElement("label", "", emotion.name);

            const slider = document.createElement("input");
            slider.type = "range";
            slider.min = "0";
            slider.max = "10";
            slider.step = "1";
            slider.value = String(selected?.intensity ?? 5);
            slider.disabled = !selected;

            const value = createElement(
                "span",
                "intensity-value",
                `${selected?.intensity ?? 5}/10`
            );

            checkbox.addEventListener("change", () => {
                const existingIndex = segment.emotions.findIndex(
                    (item) => Number(item.emotion_id) === emotionId
                );

                if (checkbox.checked && existingIndex === -1) {
                    segment.emotions.push({
                        emotion_id: emotionId,
                        intensity: Number(slider.value)
                    });
                } else if (!checkbox.checked && existingIndex !== -1) {
                    segment.emotions.splice(existingIndex, 1);
                }

                slider.disabled = !checkbox.checked;
            });

            slider.addEventListener("input", () => {
                const intensity = Number(slider.value);

                value.textContent = `${intensity}/10`;

                const existing = segment.emotions.find(
                    (item) => Number(item.emotion_id) === emotionId
                );

                if (existing) {
                    existing.intensity = intensity;
                }
            });

            row.append(checkbox, label, slider, value);
            emotionList.appendChild(row);
        });

        if (availableEmotions.length === 0) {
            emotionList.appendChild(
                createElement(
                    "p",
                    "form-hint",
                    "請先載入情緒資料，才能選擇片段情緒。"
                )
            );
        }

        emotionSection.appendChild(emotionList);
        card.appendChild(emotionSection);

        container.appendChild(card);
    });
}


/* ========================================
   SLEEP RECORD OPTIONS
======================================== */

async function loadSleepOptions() {
    const select = document.getElementById("dream-sleep-record");

    if (!select) return;

    try {
        const data = await apiRequest("/sleep-records/");
        const records = getArrayResponse(data);

        const previousValue = select.value;

        select.replaceChildren();

        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "請選擇對應的睡眠紀錄";
        select.appendChild(placeholder);

        records
            .sort((a, b) => new Date(b.sleep_end) - new Date(a.sleep_end))
            .forEach((record) => {
                const option = document.createElement("option");

                option.value = record.id;
                option.textContent =
                    `${formatDate(record.sleep_end)} ` +
                    `（起床：${formatDateTime(record.sleep_end)}）`;

                select.appendChild(option);
            });

        if (
            previousValue &&
            records.some((record) => String(record.id) === previousValue)
        ) {
            select.value = previousValue;
        }

    } catch (error) {
        console.error("Unable to load sleep options:", error);

        select.replaceChildren();

        const option = document.createElement("option");
        option.value = "";
        option.textContent = "睡眠紀錄載入失敗";

        select.appendChild(option);
    }
}


/* ========================================
   CREATE / UPDATE DREAM
======================================== */

async function handleDreamSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("dream-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (!submitButton) return;

    const dreamDate = document.getElementById("dream-date").value;
    const sleepRecordId = document.getElementById("dream-sleep-record").value;
    const content = document.getElementById("dream-content").value.trim();

    if (!dreamDate || !sleepRecordId || !content) {
        showDreamMessage(
            "請填寫夢境日期、關聯睡眠紀錄及夢境內容。",
            "error"
        );
        return;
    }

    if (dreamSegments.length === 0) {
        showDreamMessage("請至少新增一個夢境片段。", "error");
        return;
    }

    for (let index = 0; index < dreamSegments.length; index++) {
        if (!dreamSegments[index].content.trim()) {
            showDreamMessage(
                `請填寫第 ${index + 1} 個夢境片段的內容。`,
                "error"
            );
            return;
        }
    }

    /*
     * The current backend still requires legacy segment fields.
     * The frontend uses only "content" and converts it here
     * for backward compatibility.
     */
    const payload = {
        dream_date: dreamDate,
        content,
        sleep_record_id: Number(sleepRecordId),
        segments: dreamSegments.map((segment, index) => {
            const segmentContent = segment.content.trim();

            return {
                segment_order: index + 1,
                ai_content: segmentContent,
                confirmed_content: segmentContent,
                is_confirmed: true,
                emotions: segment.emotions.map((item) => ({
                    emotion_id: Number(item.emotion_id),
                    intensity: Number(item.intensity)
                }))
            };
        })
    };

    const isEditing = editingDreamId !== null;

    const endpoint = isEditing
        ? `/dreams/${editingDreamId}`
        : "/dreams/";

    submitButton.disabled = true;
    submitButton.textContent = isEditing ? "更新中..." : "儲存中...";

    try {
        await apiRequest(endpoint, {
            method: isEditing ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        editingDreamId = null;
        dreamSegments = [];

        form.reset();

        renderDreamSegments();
        updateDreamFormMode();

        showDreamMessage(
            isEditing
                ? "夢境紀錄已成功更新！"
                : "夢境紀錄已成功儲存！",
            "success"
        );

        await loadDreamRecords();
        await loadDashboardData();

    } catch (error) {
        console.error("Unable to save dream:", error);

        showDreamMessage(`儲存失敗：${error.message}`, "error");

    } finally {
        submitButton.disabled = false;
        updateDreamFormMode();
    }
}


/* ========================================
   LOAD DREAM RECORDS
======================================== */

async function loadDreamRecords() {
    const container = document.getElementById("dream-list");

    if (!container) return;

    container.textContent = "正在載入夢境紀錄...";

    try {
        const data = await apiRequest("/dreams/");

        renderDreamRecords(getArrayResponse(data));

    } catch (error) {
        console.error("Unable to load dream records:", error);

        container.textContent =
            "夢境紀錄載入失敗，請確認後端 API 是否正常。";
    }
}


/* ========================================
   RENDER DREAM RECORDS
======================================== */

function renderDreamRecords(records) {
    const container = document.getElementById("dream-list");
    const countElement = document.getElementById("dream-list-count");

    if (!container) return;

    container.replaceChildren();

    if (countElement) {
        countElement.textContent = `${records.length} 筆紀錄`;
    }

    if (records.length === 0) {
        container.appendChild(
            createElement("div", "empty-record", "尚無夢境紀錄")
        );
        return;
    }

    const sortedRecords = [...records].sort(
        (a, b) => String(b.dream_date).localeCompare(String(a.dream_date))
    );

    sortedRecords.forEach((dream) => {
        const card = createElement("article", "dream-record-card");

        /* Header */
        const header = createElement("div", "dream-record-header");

        const date = createElement(
            "div",
            "dream-record-date",
            formatDate(dream.dream_date)
        );

        const actions = createElement("div", "event-card-actions");

        actions.append(
            createActionButton(
                "編輯",
                "event-edit-button",
                () => editDreamRecord(dream.id)
            ),
            createActionButton(
                "刪除",
                "event-delete-button",
                (clickEvent) => deleteDreamRecord(
                    dream.id,
                    clickEvent.currentTarget
                )
            )
        );

        header.append(date, actions);
        card.appendChild(header);

        /* Dream content */
        card.appendChild(
            createElement(
                "p",
                "dream-record-content",
                dream.content || ""
            )
        );

        /* Dream segments */
        const segmentsContainer = createElement(
            "div",
            "dream-record-segments"
        );

        (dream.segments || [])
            .slice()
            .sort((a, b) => a.segment_order - b.segment_order)
            .forEach((segment, index) => {
                const segmentElement = createElement(
                    "div",
                    "dream-record-segment"
                );

                segmentElement.appendChild(
                    createElement(
                        "h5",
                        "",
                        `片段 ${segment.segment_order || index + 1}`
                    )
                );

                const segmentContent =
                    segment.content ||
                    segment.confirmed_content ||
                    segment.ai_content ||
                    "";

                segmentElement.appendChild(
                    createElement("p", "", segmentContent)
                );

                const emotionNames = (segment.emotions || []).map((item) => {
                    const name =
                        item.emotion?.name ||
                        item.emotion_name ||
                        availableEmotions.find(
                            (emotion) =>
                                Number(emotion.id) === Number(item.emotion_id)
                        )?.name ||
                        "未知情緒";

                    return `${name} ${item.intensity}/10`;
                });

                if (emotionNames.length > 0) {
                    segmentElement.appendChild(
                        createElement(
                            "p",
                            "",
                            `情緒：${emotionNames.join("、")}`
                        )
                    );
                }

                segmentsContainer.appendChild(segmentElement);
            });

        card.appendChild(segmentsContainer);
        container.appendChild(card);
    });
}


/* ========================================
   EDIT DREAM RECORD
======================================== */

async function editDreamRecord(dreamId) {
    const form = document.getElementById("dream-form");

    if (!form) return;

    try {
        if (availableEmotions.length === 0) {
            await loadAvailableEmotions();
        }

        await loadSleepOptions();

        const dream = await apiRequest(`/dreams/${dreamId}`);

        editingDreamId = dream.id;

        document.getElementById("dream-date").value =
            String(dream.dream_date).substring(0, 10);

        document.getElementById("dream-content").value =
            dream.content || "";

        document.getElementById("dream-sleep-record").value =
            String(dream.sleep_record_id);

        dreamSegments = (dream.segments || [])
            .slice()
            .sort((a, b) => a.segment_order - b.segment_order)
            .map((segment) => ({
                segment_order: segment.segment_order,
                content:
                    segment.content ||
                    segment.confirmed_content ||
                    segment.ai_content ||
                    "",
                emotions: (segment.emotions || []).map((item) => ({
                    emotion_id: Number(item.emotion_id),
                    intensity: Number(item.intensity)
                }))
            }));

        renderDreamSegments();
        updateDreamFormMode();

        showDreamMessage("正在編輯夢境紀錄。", "success");

        form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Unable to edit dream:", error);

        showDreamMessage(
            `無法載入夢境紀錄：${error.message}`,
            "error"
        );
    }
}


/* ========================================
   DELETE DREAM RECORD
======================================== */

async function deleteDreamRecord(dreamId, button) {
    if (!window.confirm("確定要刪除這筆夢境紀錄嗎？刪除後無法復原。")) {
        return;
    }

    if (button) {
        button.disabled = true;
        button.textContent = "刪除中...";
    }

    try {
        await apiRequest(`/dreams/${dreamId}`, {
            method: "DELETE"
        });

        if (Number(editingDreamId) === Number(dreamId)) {
            const form = document.getElementById("dream-form");

            if (form) {
                form.reset();
            }
        }

        await loadDreamRecords();
        await loadDashboardData();

        showDreamMessage("夢境紀錄已成功刪除。", "success");

    } catch (error) {
        console.error("Unable to delete dream:", error);

        showDreamMessage(`刪除失敗：${error.message}`, "error");

        if (button) {
            button.disabled = false;
            button.textContent = "刪除";
        }
    }
}



/* ========================================
   LONG-TERM STATISTICS
======================================== */

let longTermCharts = [];
let longTermPeriod = "month";


/* ----------------------------------------
   Date range helpers
---------------------------------------- */

function getLongTermDateString(value) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
}


function getLongTermDateRange(period) {
    const today = new Date();

    const endDate = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate()
    );

    let startDate = new Date(endDate);

    if (period === "week") {
        const weekday = (endDate.getDay() + 6) % 7;
        startDate.setDate(endDate.getDate() - weekday);
    } else if (period === "month") {
        startDate = new Date(
            endDate.getFullYear(),
            endDate.getMonth(),
            1
        );
    } else if (period === "year") {
        startDate = new Date(endDate.getFullYear(), 0, 1);
    }

    return {
        startDate: getLongTermDateString(startDate),
        endDate: getLongTermDateString(endDate)
    };
}


function getLongTermPreviousDate(dateString) {
    const date = new Date(`${dateString}T00:00:00`);
    date.setDate(date.getDate() - 1);

    return getLongTermDateString(date);
}


function formatLongTermDate(dateString) {
    if (!dateString) return "--";

    const parts = String(dateString).substring(0, 10).split("-");

    if (parts.length !== 3) return dateString;

    return `${parts[0]}/${parts[1]}/${parts[2]}`;
}


function getLongTermDateLabels(days) {
    return days.map((item) => {
        const date = String(item.date).substring(0, 10);
        return date.substring(5);
    });
}


/* ----------------------------------------
   Chart helpers
---------------------------------------- */

function destroyLongTermCharts() {
    longTermCharts.forEach((chart) => {
        if (chart) {
            chart.destroy();
        }
    });

    longTermCharts = [];
}


function createLongTermChartCard(container, title, description = "") {
    const card = createElement("article", "chart-card");

    card.style.marginBottom = "24px";

    const heading = createElement("div", "section-heading");
    const headingContent = document.createElement("div");

    headingContent.appendChild(
        createElement("h4", "", title)
    );

    if (description) {
        headingContent.appendChild(
            createElement("p", "form-hint", description)
        );
    }

    heading.appendChild(headingContent);
    card.appendChild(heading);

    const canvasContainer = document.createElement("div");
    canvasContainer.style.position = "relative";
    canvasContainer.style.width = "100%";
    canvasContainer.style.height = "300px";

    const canvas = document.createElement("canvas");
    canvasContainer.appendChild(canvas);
    card.appendChild(canvasContainer);

    container.appendChild(card);

    return canvas;
}


function getLongTermEmotionColor(index) {
    const colors = [
        "#8064B5",
        "#E58B9B",
        "#6C9BCF",
        "#E5AC62",
        "#70A995",
        "#B58ACB",
        "#D47D62",
        "#7D8CA8",
        "#C5A45D",
        "#8B9D65",
        "#B77B9B",
        "#639EAD"
    ];

    return colors[index % colors.length];
}


function createLongTermLineDataset(
    label,
    data,
    color,
    options = {}
) {
    return {
        label,
        data,
        borderColor: color,
        backgroundColor: color,
        borderWidth: 2,
        pointRadius: 3,
        pointHoverRadius: 5,
        tension: 0.25,
        spanGaps: false,
        fill: false,
        ...options
    };
}


function renderLongTermLineChart(
    canvas,
    labels,
    datasets,
    minimum,
    maximum,
    stepSize = 1
) {
    if (typeof Chart === "undefined") {
        const message = createElement(
            "p",
            "form-hint",
            "Chart.js 尚未載入，無法顯示圖表。"
        );

        canvas.parentElement.replaceWith(message);
        return;
    }

    if (datasets.length === 0) {
        const message = createElement(
            "p",
            "empty-record",
            "目前沒有足夠的紀錄可以顯示圖表。"
        );

        canvas.parentElement.replaceWith(message);
        return;
    }

    const chart = new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                mode: "index",
                intersect: false
            },
            plugins: {
                legend: {
                    position: "bottom",
                    labels: {
                        usePointStyle: true,
                        padding: 18
                    }
                },
                tooltip: {
                    callbacks: {
                        label(context) {
                            const value = context.parsed.y;

                            if (value === null || value === undefined) {
                                return `${context.dataset.label}：無紀錄`;
                            }

                            return `${context.dataset.label}：${Number(value).toFixed(2)}`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    title: {
                        display: true,
                        text: "日期"
                    },
                    grid: {
                        display: false
                    }
                },
                y: {
                    min: minimum,
                    max: maximum,
                    ticks: {
                        stepSize
                    }
                }
            }
        }
    });

    longTermCharts.push(chart);
}


/* ----------------------------------------
   Emotion intensity trend preparation
---------------------------------------- */

function collectLongTermEmotions(days, fieldName) {
    const emotionMap = new Map();

    days.forEach((day) => {
        const records = day[fieldName] || [];

        records.forEach((record) => {
            const emotionId = Number(record.emotion_id);

            if (!emotionMap.has(emotionId)) {
                emotionMap.set(emotionId, {
                    id: emotionId,
                    name: record.emotion_name || "未知情緒"
                });
            }
        });
    });

    return [...emotionMap.values()].sort(
        (a, b) => a.id - b.id
    );
}


function buildLongTermEmotionDatasets(days, fieldName) {
    const emotions = collectLongTermEmotions(days, fieldName);

    return emotions.map((emotion, index) => {
        const values = days.map((day) => {
            const records = day[fieldName] || [];

            const record = records.find(
                (item) => Number(item.emotion_id) === emotion.id
            );

            if (
                !record ||
                record.average_intensity === null ||
                record.average_intensity === undefined
            ) {
                return null;
            }

            const value = Number(record.average_intensity);

            return Number.isFinite(value) ? value : null;
        });

        return createLongTermLineDataset(
            emotion.name,
            values,
            getLongTermEmotionColor(index)
        );
    });
}


function buildLongTermReviewDatasets(days) {
    const emotions = new Map();

    days.forEach((day) => {
        const review = day.daytime_review;

        if (!review || review.emotion_id === null || review.emotion_id === undefined) {
            return;
        }

        const emotionId = Number(review.emotion_id);

        if (!emotions.has(emotionId)) {
            emotions.set(emotionId, {
                id: emotionId,
                name: review.emotion_name || "未知情緒"
            });
        }
    });

    const emotionList = [...emotions.values()].sort(
        (a, b) => a.id - b.id
    );

    return emotionList.map((emotion, index) => {
        const values = days.map((day) => {
            const review = day.daytime_review;

            if (
                !review ||
                Number(review.emotion_id) !== emotion.id ||
                review.intensity === null ||
                review.intensity === undefined
            ) {
                return null;
            }

            const intensity = Number(review.intensity);

            return Number.isFinite(intensity) ? intensity : null;
        });

        return createLongTermLineDataset(
            emotion.name,
            values,
            getLongTermEmotionColor(index)
        );
    });
}


/* ----------------------------------------
   Render emotion intensity charts
---------------------------------------- */

function renderLongTermIntensityCharts(container, days) {
    const labels = getLongTermDateLabels(days);

    const eventDatasets = buildLongTermEmotionDatasets(
        days,
        "daily_event_emotions"
    );

    const reviewDatasets = buildLongTermReviewDatasets(days);

    const dreamDatasets = buildLongTermEmotionDatasets(
        days,
        "nighttime_dream_emotions"
    );

    const eventCanvas = createLongTermChartCard(
        container,
        "日常事件情緒強度",
        "各種情緒在每日事件中的平均強度，彼此獨立呈現。"
    );

    renderLongTermLineChart(
        eventCanvas,
        labels,
        eventDatasets,
        0,
        10,
        1
    );

    const reviewCanvas = createLongTermChartCard(
        container,
        "日間回顧情緒強度",
        "呈現每日選定的本日主要情緒及其強度。"
    );

    renderLongTermLineChart(
        reviewCanvas,
        labels,
        reviewDatasets,
        0,
        10,
        1
    );

    const dreamCanvas = createLongTermChartCard(
        container,
        "夜間夢境情緒強度",
        "統計每日所有夢境片段中，各種情緒的平均強度。"
    );

    renderLongTermLineChart(
        dreamCanvas,
        labels,
        dreamDatasets,
        0,
        10,
        1
    );
}


/* ----------------------------------------
   Render daytime / nighttime sentiment
---------------------------------------- */

function renderLongTermSentimentChart(container, days) {
    const labels = getLongTermDateLabels(days);

    const daytimeData = days.map((day) => {
        if (
            day.daytime_sentiment === null ||
            day.daytime_sentiment === undefined
        ) {
            return null;
        }

        const value = Number(day.daytime_sentiment);

        return Number.isFinite(value) ? value : null;
    });

    const nighttimeData = days.map((day) => {
        if (
            day.nighttime_sentiment === null ||
            day.nighttime_sentiment === undefined
        ) {
            return null;
        }

        const value = Number(day.nighttime_sentiment);

        return Number.isFinite(value) ? value : null;
    });

    const canvas = createLongTermChartCard(
        container,
        "日夜情緒正負向趨勢",
        "比較日間與夜間情緒正負向分數，範圍為 -1 至 1。"
    );

    renderLongTermLineChart(
        canvas,
        labels,
        [
            createLongTermLineDataset(
                "日間情緒",
                daytimeData,
                "#8064B5"
            ),
            createLongTermLineDataset(
                "夜間情緒",
                nighttimeData,
                "#6C9BCF"
            )
        ],
        -1,
        1,
        0.2
    );
}


/* ----------------------------------------
   Monthly emotion calendar
---------------------------------------- */

function getLongTermSentimentColor(value) {
    if (value === null || value === undefined) {
        return "#E8E5ED";
    }

    const score = Number(value);

    if (!Number.isFinite(score)) {
        return "#E8E5ED";
    }

    if (score > 0.3) {
        return "#8BC6A8";
    }

    if (score < -0.3) {
        return "#E69AA5";
    }

    return "#E5C77D";
}


function createLongTermCalendarCell(dayNumber, dayData = null) {
    const cell = document.createElement("div");

    cell.style.minHeight = "76px";
    cell.style.padding = "8px 5px";
    cell.style.border = "1px solid #EEEAF3";
    cell.style.borderRadius = "9px";
    cell.style.background = "#FFFFFF";
    cell.style.boxSizing = "border-box";

    const number = createElement(
        "div",
        "",
        String(dayNumber)
    );

    number.style.fontWeight = "600";
    number.style.fontSize = "13px";
    number.style.marginBottom = "7px";

    cell.appendChild(number);

    const daytime = dayData?.daytime_sentiment ?? null;
    const nighttime = dayData?.nighttime_sentiment ?? null;

    const daytimeBar = document.createElement("div");
    daytimeBar.style.height = "9px";
    daytimeBar.style.borderRadius = "5px";
    daytimeBar.style.marginBottom = "5px";
    daytimeBar.style.background = getLongTermSentimentColor(daytime);
    daytimeBar.title = daytime === null
        ? "日間：無紀錄"
        : `日間：${Number(daytime).toFixed(2)}`;

    const nighttimeBar = document.createElement("div");
    nighttimeBar.style.height = "9px";
    nighttimeBar.style.borderRadius = "5px";
    nighttimeBar.style.background = getLongTermSentimentColor(nighttime);
    nighttimeBar.title = nighttime === null
        ? "夜間：無紀錄"
        : `夜間：${Number(nighttime).toFixed(2)}`;

    cell.append(daytimeBar, nighttimeBar);

    const tooltipParts = [
        `${dayNumber} 日`,
        daytime === null
            ? "日間：無紀錄"
            : `日間：${Number(daytime).toFixed(2)}`,
        nighttime === null
            ? "夜間：無紀錄"
            : `夜間：${Number(nighttime).toFixed(2)}`
    ];

    cell.title = tooltipParts.join("\n");

    if (dayData) {
        const hasData = daytime !== null || nighttime !== null;

        if (!hasData) {
            cell.style.opacity = "0.65";
        }
    }

    return cell;
}


function renderLongTermCalendar(container, calendarData) {
    const year = Number(calendarData.year);
    const month = Number(calendarData.month);
    const days = calendarData.days || [];

    const card = createElement("article", "chart-card");
    card.style.marginBottom = "24px";

    const heading = createElement("div", "section-heading");
    const headingContent = document.createElement("div");

    headingContent.appendChild(
        createElement("h4", "", `${year} 年 ${month} 月日夜情緒月曆`)
    );

    headingContent.appendChild(
        createElement(
            "p",
            "form-hint",
            "上方色條代表日間，下方色條代表夜間。"
        )
    );

    heading.appendChild(headingContent);
    card.appendChild(heading);

    const legend = document.createElement("div");
    legend.style.display = "flex";
    legend.style.flexWrap = "wrap";
    legend.style.gap = "12px";
    legend.style.marginBottom = "15px";
    legend.style.fontSize = "12px";

    const legendItems = [
        ["正向", "#8BC6A8"],
        ["接近中性", "#E5C77D"],
        ["負向", "#E69AA5"],
        ["無紀錄", "#E8E5ED"]
    ];

    legendItems.forEach(([label, color]) => {
        const item = document.createElement("span");
        item.style.display = "inline-flex";
        item.style.alignItems = "center";
        item.style.gap = "5px";

        const swatch = document.createElement("span");
        swatch.style.width = "10px";
        swatch.style.height = "10px";
        swatch.style.borderRadius = "3px";
        swatch.style.background = color;

        item.append(
            swatch,
            document.createTextNode(label)
        );

        legend.appendChild(item);
    });

    card.appendChild(legend);

    const grid = document.createElement("div");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(7, minmax(0, 1fr))";
    grid.style.gap = "5px";

    ["日", "一", "二", "三", "四", "五", "六"].forEach((label) => {
        const weekday = createElement(
            "div",
            "",
            label
        );

        weekday.style.textAlign = "center";
        weekday.style.fontSize = "12px";
        weekday.style.fontWeight = "600";
        weekday.style.padding = "7px 0";

        grid.appendChild(weekday);
    });

    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const lastDay = new Date(year, month, 0).getDate();

    for (let index = 0; index < firstWeekday; index++) {
        const blank = document.createElement("div");
        grid.appendChild(blank);
    }

    const dayMap = new Map();

    days.forEach((day) => {
        const dateString = String(day.date).substring(0, 10);
        const dayNumber = Number(dateString.substring(8, 10));

        dayMap.set(dayNumber, day);
    });

    for (let dayNumber = 1; dayNumber <= lastDay; dayNumber++) {
        grid.appendChild(
            createLongTermCalendarCell(
                dayNumber,
                dayMap.get(dayNumber) || null
            )
        );
    }

    card.appendChild(grid);
    container.appendChild(card);
}


/* ----------------------------------------
   Statistics period controls
---------------------------------------- */

function createLongTermPeriodControls(container) {
    const section = createElement("section", "form-section");
    section.style.marginBottom = "24px";

    const heading = createElement("div", "section-heading");
    const headingContent = document.createElement("div");

    headingContent.appendChild(
        createElement("p", "section-label", "DATE RANGE")
    );

    headingContent.appendChild(
        createElement("h3", "", "統計區間")
    );

    heading.appendChild(headingContent);
    section.appendChild(heading);

    const buttonGroup = document.createElement("div");
    buttonGroup.style.display = "flex";
    buttonGroup.style.flexWrap = "wrap";
    buttonGroup.style.gap = "8px";
    buttonGroup.style.marginBottom = "16px";

    const periods = [
        ["week", "本週"],
        ["month", "本月"],
        ["year", "本年"],
        ["custom", "自訂日期"]
    ];

    periods.forEach(([value, label]) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.dataset.period = value;
        button.className = longTermPeriod === value
            ? "primary-button"
            : "secondary-button";

        button.addEventListener("click", () => {
            longTermPeriod = value;
            loadLongTermStatistics();
        });

        buttonGroup.appendChild(button);
    });

    section.appendChild(buttonGroup);

    const customRange = document.createElement("div");
    customRange.style.display = "flex";
    customRange.style.flexWrap = "wrap";
    customRange.style.alignItems = "end";
    customRange.style.gap = "12px";

    const range = getLongTermDateRange("month");

    const startGroup = createElement("div", "form-group");
    const startLabel = createElement("label", "", "開始日期");
    const startInput = document.createElement("input");

    startInput.type = "date";
    startInput.id = "long-term-start-date";
    startInput.value = range.startDate;

    startGroup.append(startLabel, startInput);

    const endGroup = createElement("div", "form-group");
    const endLabel = createElement("label", "", "結束日期");
    const endInput = document.createElement("input");

    endInput.type = "date";
    endInput.id = "long-term-end-date";
    endInput.value = range.endDate;

    endGroup.append(endLabel, endInput);

    const applyButton = document.createElement("button");
    applyButton.type = "button";
    applyButton.className = "primary-button";
    applyButton.textContent = "套用日期";

    applyButton.addEventListener("click", () => {
        const startDate = startInput.value;
        const endDate = endInput.value;

        if (!startDate || !endDate) {
            alert("請選擇開始日期及結束日期。");
            return;
        }

        if (startDate > endDate) {
            alert("開始日期不可晚於結束日期。");
            return;
        }

        longTermPeriod = "custom";

        loadLongTermStatistics({
            startDate,
            endDate
        });
    });

    customRange.append(
        startGroup,
        endGroup,
        applyButton
    );

    section.appendChild(customRange);
    container.appendChild(section);
}


/* ----------------------------------------
   Weekly summary cards
---------------------------------------- */

async function renderLongTermWeeklySummary(container, targetDate) {
    const results = await Promise.allSettled([
        fetchStatistics("/statistics/emotions/weekly", targetDate),
        fetchStatistics("/statistics/sleep/weekly", targetDate),
        fetchStatistics("/statistics/dreams/weekly", targetDate)
    ]);

    const sections = [
        {
            title: "每週情緒統計",
            result: results[0],
            fields: [
                ["平均情緒分數", "average_sentiment"],
                ["事件數量", "event_count"]
            ]
        },
        {
            title: "每週睡眠統計",
            result: results[1],
            fields: [
                ["總睡眠時數", "total_sleep_duration"],
                ["平均睡眠品質", "average_sleep_quality"]
            ]
        },
        {
            title: "每週夢境統計",
            result: results[2],
            fields: [
                ["夢境數量", "dream_count"]
            ]
        }
    ];

    const section = createElement("section", "form-section");

    section.appendChild(
        createElement("h3", "", "每週統計摘要")
    );

    const grid = document.createElement("div");
    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(auto-fit, minmax(220px, 1fr))";
    grid.style.gap = "16px";

    sections.forEach((item) => {
        const card = createElement("article", "event-card");

        card.appendChild(
            createElement("h4", "", item.title)
        );

        if (item.result.status === "rejected") {
            card.appendChild(
                createElement(
                    "p",
                    "form-hint",
                    "此項統計目前無法載入。"
                )
            );
        } else {
            const data = item.result.value;

            item.fields.forEach(([label, key]) => {
                const value = data?.[key];

                card.appendChild(
                    createElement(
                        "p",
                        "review-card-details",
                        `${label}：${
                            value === null || value === undefined
                                ? "--"
                                : value
                        }`
                    )
                );
            });
        }

        grid.appendChild(card);
    });

    section.appendChild(grid);
    container.appendChild(section);
}


/* ----------------------------------------
   Load long-term statistics
---------------------------------------- */

async function loadLongTermStatistics(customRange = null) {
    const container = document.getElementById("statistics-content");

    if (!container) return;

    destroyLongTermCharts();
    container.replaceChildren();

    createLongTermPeriodControls(container);

    let startDate;
    let endDate;

    if (customRange) {
        startDate = customRange.startDate;
        endDate = customRange.endDate;
    } else if (longTermPeriod === "custom") {
        const defaultRange = getLongTermDateRange("month");

        startDate = defaultRange.startDate;
        endDate = defaultRange.endDate;
    } else {
        const range = getLongTermDateRange(longTermPeriod);

        startDate = range.startDate;
        endDate = range.endDate;
    }

    const dateDescription = createElement(
        "p",
        "form-hint",
        `目前統計區間：${formatLongTermDate(startDate)} ～ ${formatLongTermDate(endDate)}`
    );

    container.appendChild(dateDescription);

    const loading = createElement(
        "div",
        "empty-record",
        "正在載入長期統計資料..."
    );

    container.appendChild(loading);

    const trendUrl =
        `/statistics/charts/emotion-intensity-trend` +
        `?start_date=${encodeURIComponent(startDate)}` +
        `&end_date=${encodeURIComponent(endDate)}`;

    const sentimentUrl =
        `/statistics/charts/trend` +
        `?start_date=${encodeURIComponent(startDate)}` +
        `&end_date=${encodeURIComponent(endDate)}`;

    const calendarDate = endDate.substring(0, 7).split("-");

    const calendarUrl =
        `/statistics/charts/calendar` +
        `?year=${encodeURIComponent(calendarDate[0])}` +
        `&month=${encodeURIComponent(Number(calendarDate[1]))}`;

    const results = await Promise.allSettled([
        apiRequest(trendUrl),
        apiRequest(sentimentUrl),
        apiRequest(calendarUrl)
    ]);

    loading.remove();

    const intensityResult = results[0];
    const sentimentResult = results[1];
    const calendarResult = results[2];

    if (intensityResult.status === "fulfilled") {
        const days = intensityResult.value.days || [];

        if (days.length > 0) {
            renderLongTermIntensityCharts(container, days);
        } else {
            container.appendChild(
                createElement(
                    "div",
                    "empty-record",
                    "目前統計區間沒有情緒強度紀錄。"
                )
            );
        }
    } else {
        console.error(
            "Unable to load emotion intensity trend:",
            intensityResult.reason
        );

        container.appendChild(
            createElement(
                "div",
                "empty-record",
                "情緒強度趨勢載入失敗，請確認 API 是否正常。"
            )
        );
    }

    if (sentimentResult.status === "fulfilled") {
        const days = sentimentResult.value.days || [];

        if (days.length > 0) {
            renderLongTermSentimentChart(container, days);
        } else {
            container.appendChild(
                createElement(
                    "div",
                    "empty-record",
                    "目前沒有日夜情緒正負向資料。"
                )
            );
        }
    } else {
        console.error(
            "Unable to load sentiment trend:",
            sentimentResult.reason
        );

        container.appendChild(
            createElement(
                "div",
                "empty-record",
                "日夜情緒正負向趨勢載入失敗。"
            )
        );
    }

    if (calendarResult.status === "fulfilled") {
        renderLongTermCalendar(container, calendarResult.value);
    } else {
        console.error(
            "Unable to load emotion calendar:",
            calendarResult.reason
        );

        container.appendChild(
            createElement(
                "div",
                "empty-record",
                "日夜情緒月曆載入失敗。"
            )
        );
    }

    await renderLongTermWeeklySummary(
        container,
        endDate
    );
}

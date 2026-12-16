
import {
    apiRequest,
    getArrayResponse,
    getLocalDateString,
    parseDateTimeInput,
    toApiDateTime,
    formatDate,
    formatDateTime,
    createElement,
    createActionButton,
    showMessage
} from "./common.js";

import { loadDashboardData } from "./dashboard.js";


/* ========================================
   SLEEP RECORD STATE
======================================== */

let editingSleepId = null;


/* ========================================
   DATE AND TIME HELPERS
======================================== */

function initializeSleepDateTime() {
    const startDateInput = document.getElementById("sleep-start-date");
    const startTimeInput = document.getElementById("sleep-start-time");
    const endDateInput = document.getElementById("sleep-end-date");
    const endTimeInput = document.getElementById("sleep-end-time");

    const now = new Date();
    const start = new Date(now.getTime() - 8 * 60 * 60 * 1000);

    if (startDateInput) {
        startDateInput.value = getLocalDateString(start);
    }

    if (startTimeInput) {
        startTimeInput.value =
            `${String(start.getHours()).padStart(2, "0")}:` +
            `${String(start.getMinutes()).padStart(2, "0")}`;
    }

    if (endDateInput) {
        endDateInput.value = getLocalDateString(now);
    }

    if (endTimeInput) {
        endTimeInput.value =
            `${String(now.getHours()).padStart(2, "0")}:` +
            `${String(now.getMinutes()).padStart(2, "0")}`;
    }

    syncSleepDateTimeFields();
}


function syncSleepDateTimeFields() {
    const startDate = document.getElementById("sleep-start-date");
    const startTime = document.getElementById("sleep-start-time");
    const endDate = document.getElementById("sleep-end-date");
    const endTime = document.getElementById("sleep-end-time");

    const startHidden = document.getElementById("sleep-start");
    const endHidden = document.getElementById("sleep-end");

    if (startHidden && startDate && startTime) {
        startHidden.value =
            startDate.value && startTime.value
                ? `${startDate.value}T${startTime.value}`
                : "";
    }

    if (endHidden && endDate && endTime) {
        endHidden.value =
            endDate.value && endTime.value
                ? `${endDate.value}T${endTime.value}`
                : "";
    }
}


function setSleepDateTimeControls(prefix, dateTimeValue) {
    if (!dateTimeValue) return;

    const date = new Date(dateTimeValue);

    if (Number.isNaN(date.getTime())) return;

    const dateInput = document.getElementById(`${prefix}-date`);
    const timeInput = document.getElementById(`${prefix}-time`);

    if (dateInput) {
        dateInput.value = getLocalDateString(date);
    }

    if (timeInput) {
        timeInput.value =
            `${String(date.getHours()).padStart(2, "0")}:` +
            `${String(date.getMinutes()).padStart(2, "0")}`;
    }
}


/* ========================================
   FORM INITIALIZATION
======================================== */

export function initializeSleepForm() {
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

    initializeSleepDateTime();
    updateSleepQualityValue();
    updateSleepFormMode();
}


/* ========================================
   FORM DISPLAY
======================================== */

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


/* ========================================
   CREATE / UPDATE SLEEP RECORD
======================================== */

async function handleSleepSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("sleep-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (!submitButton) return;

    syncSleepDateTimeFields();

    const sleepStart = document.getElementById("sleep-start")?.value.trim();
    const sleepEnd = document.getElementById("sleep-end")?.value.trim();
    const qualityInput = document.getElementById("sleep-quality");
    const notesInput = document.getElementById("sleep-notes");

    const notes = notesInput?.value.trim() || "";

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
        sleep_quality: qualityInput?.value === ""
            ? null
            : Number(qualityInput?.value),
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


/* ========================================
   LOAD SLEEP RECORDS
======================================== */

export async function loadSleepRecords() {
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


/* ========================================
   SLEEP RECORD OPTIONS
======================================== */

export async function loadSleepOptions() {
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
   SLEEP DURATION
======================================== */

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


/* ========================================
   RENDER SLEEP RECORDS
======================================== */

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

        if (
            record.sleep_quality !== null &&
            record.sleep_quality !== undefined
        ) {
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


/* ========================================
   EDIT SLEEP RECORD
======================================== */

async function editSleepRecord(sleepId) {
    const form = document.getElementById("sleep-form");

    if (!form) return;

    try {
        const record = await apiRequest(`/sleep-records/${sleepId}`);

        editingSleepId = record.id;

        setSleepDateTimeControls(
            "sleep-start",
            record.sleep_start
        );

        setSleepDateTimeControls(
            "sleep-end",
            record.sleep_end
        );

        const qualityInput = document.getElementById("sleep-quality");

        if (qualityInput) {
            qualityInput.value = record.sleep_quality ?? 0;
        }

        const notesInput = document.getElementById("sleep-notes");

        if (notesInput) {
            notesInput.value = record.notes || "";
        }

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

        showSleepMessage(
            `無法載入睡眠紀錄：${error.message}`,
            "error"
        );
    }
}


/* ========================================
   DELETE SLEEP RECORD
======================================== */

async function deleteSleepRecord(sleepId, button) {
    if (
        !window.confirm(
            "確定要刪除這筆睡眠紀錄嗎？刪除後無法復原。"
        )
    ) {
        return;
    }

    button.disabled = true;
    button.textContent = "刪除中...";

    try {
        await apiRequest(`/sleep-records/${sleepId}`, {
            method: "DELETE"
        });

        if (editingSleepId === sleepId) {
            document.getElementById("sleep-form")?.reset();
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

// ========================================
// DAILY EVENTS
// ========================================

import {
    apiRequest,
    getArrayResponse,
    getLocalDateString,
    padTimeNumber,
    isValidTimeInput,
    formatDateTime,
    createElement,
    createActionButton,
    showMessage,
    hasValidSentimentScore
} from "./common.js";

import { loadDashboardData } from "./dashboard.js";
import { loadReviewAnalysis } from "./review.js";


// ========================================
// SHARED EMOTION DATA
// ========================================

export let availableEmotions = [];

const selectedEmotions = new Map();

let editingEventId = null;
let preserveEventMessageOnReset = false;


// ========================================
// INITIALIZATION
// ========================================

export function initializeEvents() {
    initializeEventDateTime();
    initializeEventForm();
    initializeEventEmotionSelection();

    loadAvailableEmotions();
    loadEventRecords();
}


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


// ========================================
// EVENT FORM
// ========================================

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


// ========================================
// EMOTION SELECTION
// ========================================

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


// ========================================
// LOAD AVAILABLE EMOTIONS
// ========================================

export async function loadAvailableEmotions() {
    try {
        const data = await apiRequest("/emotions/");

        availableEmotions = getArrayResponse(data);

        renderEmotionOptions();
        renderSelectedEmotions();

        return availableEmotions;

    } catch (error) {
        console.error("Unable to load available emotions:", error);

        availableEmotions = [];

        renderEmotionOptions();
        renderSelectedEmotions();

        return [];
    }
}


// ========================================
// RENDER EMOTION OPTIONS
// ========================================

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

        if (isSelected) {
            button.classList.add("selected");
        }

        button.setAttribute("aria-pressed", String(isSelected));

        container.appendChild(button);
    });
}


// ========================================
// RENDER SELECTED EMOTIONS
// ========================================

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

        const intensityLabel = createElement(
            "label",
            "",
            "情緒強度"
        );

        const slider = document.createElement("input");

        slider.type = "range";
        slider.min = "0";
        slider.max = "10";
        slider.step = "1";
        slider.value = String(intensity);

        slider.setAttribute(
            "aria-label",
            `${emotion.name}的情緒強度`
        );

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


// ========================================
// SUBMIT EVENT
// ========================================

async function handleEventSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("event-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (!submitButton) return;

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

    submitButton.textContent = isEditing
        ? "更新中..."
        : "儲存中...";

    try {
        await apiRequest(endpoint, {
            method: isEditing ? "PUT" : "POST",
            body: JSON.stringify(payload)
        });

        preserveEventMessageOnReset = true;

        form.reset();

        showEventMessage(
            isEditing
                ? "事件已成功更新！"
                : "事件已成功儲存！",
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


// ========================================
// EVENT MESSAGE
// ========================================

function showEventMessage(message, type = "") {
    showMessage("event-form-message", message, type);
}


// ========================================
// EVENT RECORDS
// ========================================

export async function loadEventRecords() {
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


// ========================================
// EVENT SENTIMENT
// ========================================

function getEventSentimentInterpretation(score) {
    if (!hasValidSentimentScore(score)) {
        return {
            label: "尚無法計算",
            className: "unavailable"
        };
    }

    const value = Number(score);

    if (value > 0.3) {
        return {
            label: "正向",
            className: "positive"
        };
    }

    if (value > 0.1) {
        return {
            label: "偏正向",
            className: "slightly-positive"
        };
    }

    if (value >= -0.1) {
        return {
            label: "中性",
            className: "neutral"
        };
    }

    if (value >= -0.3) {
        return {
            label: "偏負向",
            className: "slightly-negative"
        };
    }

    return {
        label: "負向",
        className: "negative"
    };
}


function renderEventSentiment(event) {
    const container = createElement(
        "div",
        "event-card-sentiment"
    );

    const label = createElement(
        "span",
        "event-sentiment-label",
        "事件正負向"
    );

    const scoreElement = createElement(
        "span",
        "event-sentiment-score"
    );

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

    container.append(
        label,
        scoreElement,
        interpretationElement
    );

    return container;
}


// ========================================
// RENDER EVENT RECORDS
// ========================================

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
            createElement(
                "div",
                "empty-record",
                "尚無日常事件紀錄"
            )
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

        const actions = createElement(
            "div",
            "event-card-actions"
        );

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


// ========================================
// EDIT EVENT
// ========================================

async function editDailyEvent(event) {
    const form = document.getElementById("event-form");

    if (!form) return;

    try {
        if (availableEmotions.length === 0) {
            await loadAvailableEmotions();
        }

        if (availableEmotions.length === 0) {
            showEventMessage(
                "無法載入情緒選項，請稍後再試。",
                "error"
            );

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

        document.getElementById("event-title").value =
            event.title || "";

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

        showEventMessage(
            `正在編輯事件：${event.title}`,
            "success"
        );

        form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });

    } catch (error) {
        console.error("Unable to edit event:", error);

        showEventMessage(
            `無法載入事件：${error.message}`,
            "error"
        );
    }
}


// ========================================
// DELETE EVENT
// ========================================

async function deleteDailyEvent(eventId, button) {
    if (!window.confirm(
        "確定要刪除這筆日常事件嗎？刪除後無法復原。"
    )) {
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

        showEventMessage(
            `刪除失敗：${error.message}`,
            "error"
        );

        button.disabled = false;
        button.textContent = "刪除";
    }
}
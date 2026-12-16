// ========================================
// COMMON FUNCTIONS
// ========================================

import { API_BASE_URL } from "./config.js";


// ========================================
// DATE FUNCTIONS
// ========================================

export function padTimeNumber(value) {
    return String(value).padStart(2, "0");
}


export function getLocalDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = padTimeNumber(date.getMonth() + 1);
    const day = padTimeNumber(date.getDate());

    return `${year}-${month}-${day}`;
}


export function initializeDate() {
    const dateElement = document.getElementById("current-date");

    if (!dateElement) return;

    dateElement.textContent = new Date().toLocaleDateString("zh-TW", {
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "long"
    });
}


export function getRecentSevenDates() {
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


export function formatDate(dateString) {
    if (!dateString) {
        return "日期未記錄";
    }

    const datePart = String(dateString).substring(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
        return dateString;
    }

    return datePart.replace(/-/g, "/");
}


export function formatDateTime(dateTimeString) {
    if (!dateTimeString) {
        return "時間未記錄";
    }

    const date = new Date(dateTimeString);

    if (Number.isNaN(date.getTime())) {
        return dateTimeString;
    }

    return date.toLocaleString("zh-TW", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
    }).replace(/\//g, "/");
}


// ========================================
// DATE TIME INPUT FUNCTIONS
// ========================================

export function isValidTimeInput(value) {
    if (!value) return false;

    return /^([01]\d|2[0-3]):([0-5]\d)$/.test(value);
}


export function parseDateTimeInput(value) {
    if (!value || typeof value !== "string") {
        return null;
    }

    const normalizedValue = value.trim().replace(" ", "T");

    const match = normalizedValue.match(
        /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/
    );

    if (!match) {
        return null;
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);

    const date = new Date(year, month - 1, day, hour, minute);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day ||
        date.getHours() !== hour ||
        date.getMinutes() !== minute
    ) {
        return null;
    }

    return date;
}


export function toApiDateTime(value) {
    if (!value) return "";

    const normalizedValue = String(value)
        .trim()
        .replace(" ", "T");

    if (normalizedValue.length === 16) {
        return `${normalizedValue}:00`;
    }

    return normalizedValue;
}


export function formatDateTimeInput(value) {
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
    const hour = padTimeNumber(date.getHours());
    const minute = padTimeNumber(date.getMinutes());

    return `${year}-${month}-${day}T${hour}:${minute}`;
}


// ========================================
// DATA VALIDATION
// ========================================

export function hasValidSentimentScore(value) {
    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return false;
    }

    return Number.isFinite(Number(value));
}


// ========================================
// API FUNCTIONS
// ========================================

export async function apiRequest(endpoint, options = {}) {
    const headers = {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers
    };

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        ...options,
        headers
    });

    if (!response.ok) {
        let errorMessage = `API 請求失敗：${response.status}`;

        try {
            const errorData = await response.json();

            if (typeof errorData.detail === "string") {
                errorMessage = errorData.detail;
            } else if (Array.isArray(errorData.detail)) {
                errorMessage = errorData.detail
                    .map(error => error.msg || JSON.stringify(error))
                    .join("、");
            }
        } catch {
            // 無法解析錯誤內容時，保留預設錯誤訊息
        }

        throw new Error(errorMessage);
    }

    if (response.status === 204) {
        return null;
    }

    return await response.json();
}


export function getArrayResponse(data) {
    if (Array.isArray(data)) {
        return data;
    }

    if (data && Array.isArray(data.items)) {
        return data.items;
    }

    return [];
}


export async function fetchStatistics(endpoint, targetDate) {
    return await apiRequest(
        `${endpoint}?target_date=${encodeURIComponent(targetDate)}`
    );
}


// ========================================
// DOM FUNCTIONS
// ========================================

export function setElementText(elementId, value) {
    const element = document.getElementById(elementId);

    if (!element) return;

    element.textContent = value ?? "";
}


export function showMessage(elementId, message, type = "") {
    const messageElement = document.getElementById(elementId);

    if (!messageElement) return;

    messageElement.textContent = message;
    messageElement.className = "form-message";

    if (type) {
        messageElement.classList.add(type);
    }
}


export function createElement(tagName, className = "", textContent = "") {
    const element = document.createElement(tagName);

    if (className) {
        element.className = className;
    }

    if (textContent !== undefined && textContent !== null) {
        element.textContent = textContent;
    }

    return element;
}


export function createActionButton(
    text,
    className,
    onClick
) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = className;
    button.textContent = text;

    if (typeof onClick === "function") {
        button.addEventListener("click", onClick);
    }

    return button;
}

// ========================================
// DAYTIME REVIEW
// ========================================

import {
    apiRequest,
    getArrayResponse,
    getLocalDateString,
    formatDate,
    createElement,
    createActionButton,
    showMessage,
    fetchStatistics,
    hasValidSentimentScore
} from "./common.js";

import {
    availableEmotions,
    loadAvailableEmotions
} from "./events.js";

import { loadDashboardData } from "./dashboard.js";


// ========================================
// REVIEW STATE
// ========================================

let editingReviewId = null;
let preserveReviewMessageOnReset = false;
let reviewEmotionDropdownInitialized = false;


// ========================================
// INITIALIZATION
// ========================================

export async function initializeReviewPage() {
    initializeReviewDate();
    initializeReviewForm();
    initializeReviewSliders();

    await loadAvailableEmotions();

    renderReviewEmotionOptions();
    initializeReviewEmotionDropdown();

    const reviewDate = document.getElementById("review-date");

    if (reviewDate?.value) {
        await loadReviewAnalysis(reviewDate.value);
    }

    await loadReviewRecords();
}


// ========================================
// REVIEW DATE
// ========================================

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


// ========================================
// REVIEW FORM
// ========================================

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

            syncReviewEmotionDropdown();
            closeReviewEmotionDropdown();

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


// ========================================
// REVIEW SLIDERS
// ========================================

function initializeReviewSliders() {
    const intensitySlider = document.getElementById("review-intensity");

    if (intensitySlider) {
        intensitySlider.addEventListener(
            "input",
            updateReviewSliderValues
        );
    }

    updateReviewSliderValues();
}


function updateReviewSliderValues() {
    const intensitySlider = document.getElementById("review-intensity");

    const intensityValue = document.getElementById(
        "review-intensity-value"
    );

    if (intensitySlider && intensityValue) {
        intensityValue.textContent = `${intensitySlider.value}/10`;
    }
}


// ========================================
// REVIEW EMOTION OPTIONS
// ========================================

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
            emotion => String(emotion.id) === previousValue
        )
    ) {
        select.value = previousValue;
    }

    renderCustomReviewEmotionOptions();
    syncReviewEmotionDropdown();
}


// ========================================
// CUSTOM REVIEW EMOTION DROPDOWN
// ========================================

function initializeReviewEmotionDropdown() {
    const dropdown = document.getElementById(
        "review-main-emotion-dropdown"
    );

    const trigger = document.getElementById(
        "review-main-emotion-trigger"
    );

    const optionsContainer = document.getElementById(
        "review-main-emotion-options"
    );

    const select = document.getElementById(
        "review-main-emotion"
    );

    if (
        !dropdown ||
        !trigger ||
        !optionsContainer ||
        !select
    ) {
        return;
    }

    // 避免隱藏的原生 select 阻止表單送出
    select.required = false;

    if (reviewEmotionDropdownInitialized) {
        syncReviewEmotionDropdown();
        return;
    }

    reviewEmotionDropdownInitialized = true;

    trigger.addEventListener("click", () => {
        if (dropdown.classList.contains("open")) {
            closeReviewEmotionDropdown();
        } else {
            openReviewEmotionDropdown();
        }
    });

    optionsContainer.addEventListener("click", event => {
        const optionButton = event.target.closest(
            ".custom-emotion-option"
        );

        if (!optionButton) return;

        const selectedValue = optionButton.dataset.value;

        select.value = selectedValue;

        syncReviewEmotionDropdown();
        closeReviewEmotionDropdown();

        trigger.focus();
    });

    optionsContainer.addEventListener("keydown", event => {
        const optionButtons = Array.from(
            optionsContainer.querySelectorAll(
                ".custom-emotion-option"
            )
        );

        if (optionButtons.length === 0) return;

        const currentIndex = optionButtons.indexOf(
            document.activeElement
        );

        let nextIndex = currentIndex;

        if (event.key === "ArrowDown") {
            event.preventDefault();

            nextIndex = currentIndex < 0
                ? 0
                : (currentIndex + 1) % optionButtons.length;

        } else if (event.key === "ArrowUp") {
            event.preventDefault();

            nextIndex = currentIndex < 0
                ? optionButtons.length - 1
                : (
                    currentIndex - 1 + optionButtons.length
                ) % optionButtons.length;

        } else if (event.key === "Home") {
            event.preventDefault();
            nextIndex = 0;

        } else if (event.key === "End") {
            event.preventDefault();
            nextIndex = optionButtons.length - 1;

        } else if (event.key === "Escape") {
            event.preventDefault();

            closeReviewEmotionDropdown();
            trigger.focus();

            return;
        }

        if (nextIndex !== currentIndex) {
            optionButtons[nextIndex].focus();
        }
    });

    // 原生 select 值改變時，同步自訂選單
    select.addEventListener("change", () => {
        syncReviewEmotionDropdown();
    });

    // 點擊選單外部時收合
    document.addEventListener("click", event => {
        if (!dropdown.contains(event.target)) {
            closeReviewEmotionDropdown();
        }
    });

    // 開啟選單時，使用鍵盤操作選項
    trigger.addEventListener("keydown", event => {
        if (
            event.key === "ArrowDown" ||
            event.key === "ArrowUp"
        ) {
            event.preventDefault();

            openReviewEmotionDropdown();

            const optionButtons = optionsContainer.querySelectorAll(
                ".custom-emotion-option"
            );

            if (optionButtons.length === 0) return;

            if (event.key === "ArrowDown") {
                optionButtons[0].focus();
            } else {
                optionButtons[optionButtons.length - 1].focus();
            }
        }

        if (event.key === "Escape") {
            closeReviewEmotionDropdown();
        }
    });

    renderCustomReviewEmotionOptions();
    syncReviewEmotionDropdown();
}


// ========================================
// RENDER CUSTOM REVIEW EMOTION OPTIONS
// ========================================

function renderCustomReviewEmotionOptions() {
    const optionsContainer = document.getElementById(
        "review-main-emotion-options"
    );

    if (!optionsContainer) return;

    optionsContainer.replaceChildren();

    if (!Array.isArray(availableEmotions) ||
        availableEmotions.length === 0) {

        const emptyMessage = document.createElement("div");

        emptyMessage.className = "custom-emotion-empty";
        emptyMessage.textContent = "目前沒有可選擇的情緒";

        optionsContainer.appendChild(emptyMessage);

        return;
    }

    availableEmotions.forEach(emotion => {
        const optionButton = document.createElement("button");

        optionButton.type = "button";
        optionButton.className = "custom-emotion-option";
        optionButton.dataset.value = String(emotion.id);
        optionButton.textContent = emotion.name;
        optionButton.setAttribute("role", "option");
        optionButton.setAttribute("aria-selected", "false");

        optionsContainer.appendChild(optionButton);
    });

    syncReviewEmotionDropdown();
}


// ========================================
// SYNC CUSTOM REVIEW EMOTION DROPDOWN
// ========================================

function syncReviewEmotionDropdown() {
    const select = document.getElementById(
        "review-main-emotion"
    );

    const label = document.getElementById(
        "review-main-emotion-label"
    );

    const optionsContainer = document.getElementById(
        "review-main-emotion-options"
    );

    if (!select || !label || !optionsContainer) return;

    const selectedOption = select.selectedOptions[0];

    label.textContent = selectedOption?.textContent ||
        "請選擇本日主要情緒";

    const optionButtons = optionsContainer.querySelectorAll(
        ".custom-emotion-option"
    );

    optionButtons.forEach(button => {
        const isSelected =
            button.dataset.value === select.value &&
            select.value !== "";

        button.classList.toggle("selected", isSelected);

        button.setAttribute(
            "aria-selected",
            String(isSelected)
        );
    });
}


// ========================================
// OPEN REVIEW EMOTION DROPDOWN
// ========================================

function openReviewEmotionDropdown() {
    const dropdown = document.getElementById(
        "review-main-emotion-dropdown"
    );

    const trigger = document.getElementById(
        "review-main-emotion-trigger"
    );

    const optionsContainer = document.getElementById(
        "review-main-emotion-options"
    );

    if (!dropdown || !trigger || !optionsContainer) return;

    dropdown.classList.add("open");

    optionsContainer.hidden = false;

    trigger.setAttribute("aria-expanded", "true");
}


// ========================================
// CLOSE REVIEW EMOTION DROPDOWN
// ========================================

function closeReviewEmotionDropdown() {
    const dropdown = document.getElementById(
        "review-main-emotion-dropdown"
    );

    const trigger = document.getElementById(
        "review-main-emotion-trigger"
    );

    const optionsContainer = document.getElementById(
        "review-main-emotion-options"
    );

    if (!dropdown || !trigger || !optionsContainer) return;

    dropdown.classList.remove("open");

    optionsContainer.hidden = true;

    trigger.setAttribute("aria-expanded", "false");
}


// ========================================
// SUBMIT REVIEW
// ========================================

async function handleReviewSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("review-form");

    if (!form) return;

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    if (!submitButton) return;

    const reviewDate = document.getElementById("review-date").value;

    const mainEmotionId = document.getElementById(
        "review-main-emotion"
    ).value;

    const intensity = Number(
        document.getElementById("review-intensity").value
    );

    const notes = document.getElementById("review-notes").value.trim();

    if (!reviewDate || !mainEmotionId) {
        showReviewMessage(
            "請選擇日期及本日主要情緒。",
            "error"
        );

        if (!mainEmotionId) {
            document.getElementById(
                "review-main-emotion-trigger"
            )?.focus();
        }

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

    submitButton.textContent = isEditing
        ? "更新中..."
        : "儲存中...";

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
            isEditing
                ? "日間回顧已成功更新！"
                : "日間回顧已成功儲存！",
            "success"
        );

        await loadReviewRecords();
        await loadDashboardData();
        await loadReviewAnalysis(reviewDate);

    } catch (error) {
        console.error(
            "Unable to save daytime review:",
            error
        );

        showReviewMessage(
            `${isEditing ? "更新" : "儲存"}失敗：${error.message}`,
            "error"
        );

    } finally {
        submitButton.disabled = false;
        updateReviewFormMode();
    }
}


// ========================================
// REVIEW FORM MODE
// ========================================

function updateReviewFormMode() {
    const form = document.getElementById("review-form");

    if (!form) return;

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    if (submitButton) {
        submitButton.textContent = editingReviewId === null
            ? "儲存回顧"
            : "更新回顧";
    }
}


// ========================================
// REVIEW MESSAGE
// ========================================

function showReviewMessage(message, type = "") {
    showMessage("review-form-message", message, type);
}


// ========================================
// LOAD REVIEW RECORDS
// ========================================

export async function loadReviewRecords() {
    const container = document.getElementById("review-list");

    if (!container) return;

    container.textContent = "正在載入日間回顧紀錄...";

    try {
        const data = await apiRequest("/daytime-reviews/");

        renderReviewRecords(getArrayResponse(data));

    } catch (error) {
        console.error(
            "Unable to load daytime reviews:",
            error
        );

        container.textContent =
            "日間回顧紀錄載入失敗，請確認後端 API 是否正常。";
    }
}


// ========================================
// RENDER REVIEW RECORDS
// ========================================

function renderReviewRecords(reviews) {
    const container = document.getElementById("review-list");

    const countElement = document.getElementById(
        "review-list-count"
    );

    if (!container) return;

    container.replaceChildren();

    if (countElement) {
        countElement.textContent = `${reviews.length} 筆紀錄`;
    }

    if (reviews.length === 0) {
        container.appendChild(
            createElement(
                "div",
                "empty-record",
                "尚無日間回顧紀錄"
            )
        );

        return;
    }

    const sortedReviews = [...reviews].sort((a, b) => {
        return String(b.review_date).localeCompare(
            String(a.review_date)
        );
    });

    sortedReviews.forEach((review) => {
        const card = createElement("article", "review-card");

        const header = createElement(
            "div",
            "review-card-header"
        );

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

        const details = createElement(
            "div",
            "review-card-details"
        );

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
                createElement(
                    "p",
                    "review-card-notes",
                    review.notes
                )
            );
        }

        const actions = createElement(
            "div",
            "review-card-actions"
        );

        actions.append(
            createActionButton(
                "編輯",
                "event-edit-button",
                () => editDaytimeReview(review.id)
            ),

            createActionButton(
                "刪除",
                "event-delete-button",
                clickEvent => deleteDaytimeReview(
                    review.id,
                    clickEvent.currentTarget
                )
            )
        );

        card.appendChild(actions);

        container.appendChild(card);
    });
}


// ========================================
// EDIT REVIEW
// ========================================

async function editDaytimeReview(reviewId) {
    const form = document.getElementById("review-form");

    if (!form) return;

    try {
        if (availableEmotions.length === 0) {
            await loadAvailableEmotions();
            renderReviewEmotionOptions();
        }

        const review = await apiRequest(
            `/daytime-reviews/${reviewId}`
        );

        if (
            !availableEmotions.some(
                emotion =>
                    Number(emotion.id) ===
                    Number(review.main_emotion_id)
            )
        ) {
            throw new Error(
                "找不到這筆回顧所使用的主要情緒。"
            );
        }

        editingReviewId = review.id;

        document.getElementById("review-date").value =
            String(review.review_date).substring(0, 10);

        document.getElementById("review-main-emotion").value =
            String(review.main_emotion_id);

        syncReviewEmotionDropdown();

        document.getElementById("review-intensity").value =
            String(review.intensity);

        document.getElementById("review-notes").value =
            review.notes || "";

        updateReviewSliderValues();
        updateReviewFormMode();

        closeReviewEmotionDropdown();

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
        console.error(
            "Unable to edit daytime review:",
            error
        );

        showReviewMessage(
            `無法載入回顧：${error.message}`,
            "error"
        );
    }
}


// ========================================
// DELETE REVIEW
// ========================================

async function deleteDaytimeReview(reviewId, button) {
    if (!window.confirm(
        "確定要刪除這筆日間回顧嗎？刪除後無法復原。"
    )) {
        return;
    }

    button.disabled = true;
    button.textContent = "刪除中...";

    try {
        await apiRequest(
            `/daytime-reviews/${reviewId}`,
            {
                method: "DELETE"
            }
        );

        if (editingReviewId === reviewId) {
            document.getElementById("review-form").reset();
        }

        await loadReviewRecords();
        await loadDashboardData();

        const reviewDate = document.getElementById("review-date");

        if (reviewDate?.value) {
            await loadReviewAnalysis(reviewDate.value);
        }

        showReviewMessage(
            "日間回顧已成功刪除。",
            "success"
        );

    } catch (error) {
        console.error(
            "Unable to delete daytime review:",
            error
        );

        showReviewMessage(
            `刪除失敗：${error.message}`,
            "error"
        );

        button.disabled = false;
        button.textContent = "刪除";
    }
}


// ========================================
// DAYTIME EMOTION ANALYSIS
// ========================================

export async function loadReviewAnalysis(targetDate) {
    const sentimentElement = document.getElementById(
        "review-sentiment-result"
    );

    const descriptionElement = document.getElementById(
        "review-sentiment-description"
    );

    const summaryContainer = document.getElementById(
        "review-emotion-summary"
    );

    if (
        !sentimentElement ||
        !summaryContainer ||
        !targetDate
    ) {
        return;
    }

    sentimentElement.textContent = "載入中...";

    if (descriptionElement) {
        descriptionElement.textContent =
            "正在計算本日整體情緒...";
    }

    summaryContainer.textContent = "正在載入情緒摘要...";

    try {
        const data = await fetchStatistics(
            "/statistics/emotions/daily",
            targetDate
        );

        updateReviewSentiment(data);

        renderReviewEmotionSummary(
            data.emotion_summary || []
        );

    } catch (error) {
        console.error(
            "Unable to load review analysis:",
            error
        );

        sentimentElement.textContent = "--";

        if (descriptionElement) {
            descriptionElement.textContent =
                "情緒分析載入失敗，請確認後端 API 是否正常。";
        }

        summaryContainer.textContent =
            "情緒摘要載入失敗，請稍後再試。";
    }
}


// ========================================
// UPDATE REVIEW SENTIMENT
// ========================================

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
        descriptionElement.textContent =
            "本日整體情緒偏向正面。";

    } else if (score < -0.3) {
        descriptionElement.textContent =
            "本日整體情緒偏向負面。";

    } else {
        descriptionElement.textContent =
            "本日整體情緒接近中性。";
    }
}


// ========================================
// RENDER REVIEW EMOTION SUMMARY
// ========================================

function renderReviewEmotionSummary(summary) {
    const container = document.getElementById(
        "review-emotion-summary"
    );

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

        const header = createElement(
            "div",
            "event-card-header"
        );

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

        const details = createElement(
            "div",
            "review-card-details"
        );

        const average = Number(item.average_intensity);

        const averageIntensity = createElement(
            "span",
            "",
            `平均強度：${
                Number.isFinite(average)
                    ? average.toFixed(1)
                    : "--"
            }/10`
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

        details.append(
            averageIntensity,
            sentiment
        );

        card.appendChild(details);

        container.appendChild(card);
    });
}

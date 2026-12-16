
import {
    apiRequest,
    getArrayResponse,
    getLocalDateString,
    formatDate,
    formatDateTime,
    createElement,
    createActionButton,
    showMessage
} from "./common.js";

import {
    availableEmotions,
    loadAvailableEmotions
} from "./events.js";

import { loadSleepOptions } from "./sleep.js";
import { loadDashboardData } from "./dashboard.js";


/* ========================================
   DREAM RECORD STATE
======================================== */

let editingDreamId = null;
let dreamSegments = [];
let dreamSleepDropdownInitialized = false;


/* ========================================
   FORM INITIALIZATION
======================================== */

export async function initializeDreamForm() {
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

            syncDreamSleepDropdown();
            closeDreamSleepDropdown();

            renderDreamSegments();
            updateDreamFormMode();
            showDreamMessage("");
        }, 0);
    });

    const addButton = document.getElementById("add-dream-segment");

    if (addButton) {
        addButton.addEventListener("click", addDreamSegment);
    }

    await Promise.all([
        loadAvailableEmotions(),
        loadSleepOptions()
    ]);

    initializeDreamSleepDropdown();

    renderDreamSegments();
    updateDreamFormMode();
}


/* ========================================
   FORM DISPLAY
======================================== */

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
   CUSTOM DREAM SLEEP DROPDOWN
======================================== */

function initializeDreamSleepDropdown() {
    const dropdown = document.getElementById(
        "dream-sleep-record-dropdown"
    );

    const trigger = document.getElementById(
        "dream-sleep-record-trigger"
    );

    const optionsContainer = document.getElementById(
        "dream-sleep-record-options"
    );

    const select = document.getElementById(
        "dream-sleep-record"
    );

    if (
        !dropdown ||
        !trigger ||
        !optionsContainer ||
        !select
    ) {
        return;
    }

    // 隱藏原生 select 不使用 required
    // 必填驗證由 handleDreamSubmit 處理
    select.required = false;

    if (dreamSleepDropdownInitialized) {
        renderCustomDreamSleepOptions();
        syncDreamSleepDropdown();
        return;
    }

    dreamSleepDropdownInitialized = true;

    trigger.addEventListener("click", () => {
        if (dropdown.classList.contains("open")) {
            closeDreamSleepDropdown();
        } else {
            openDreamSleepDropdown();
        }
    });

    optionsContainer.addEventListener("click", event => {
        const optionButton = event.target.closest(
            ".custom-emotion-option"
        );

        if (!optionButton) return;

        select.value = optionButton.dataset.value;

        syncDreamSleepDropdown();
        closeDreamSleepDropdown();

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

            closeDreamSleepDropdown();
            trigger.focus();

            return;
        }

        if (nextIndex !== currentIndex) {
            optionButtons[nextIndex].focus();
        }
    });

    select.addEventListener("change", () => {
        syncDreamSleepDropdown();
    });

    document.addEventListener("click", event => {
        if (!dropdown.contains(event.target)) {
            closeDreamSleepDropdown();
        }
    });

    trigger.addEventListener("keydown", event => {
        if (
            event.key === "ArrowDown" ||
            event.key === "ArrowUp"
        ) {
            event.preventDefault();

            openDreamSleepDropdown();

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
            closeDreamSleepDropdown();
        }
    });

    renderCustomDreamSleepOptions();
    syncDreamSleepDropdown();
}


/* ========================================
   RENDER CUSTOM DREAM SLEEP OPTIONS
======================================== */

function renderCustomDreamSleepOptions() {
    const select = document.getElementById(
        "dream-sleep-record"
    );

    const optionsContainer = document.getElementById(
        "dream-sleep-record-options"
    );

    if (!select || !optionsContainer) return;

    optionsContainer.replaceChildren();

    const sleepOptions = Array.from(select.options)
        .filter(option => option.value !== "");

    if (sleepOptions.length === 0) {
        const emptyMessage = document.createElement("div");

        emptyMessage.className = "custom-emotion-empty";
        emptyMessage.textContent = "目前沒有可選擇的睡眠紀錄";

        optionsContainer.appendChild(emptyMessage);

        syncDreamSleepDropdown();

        return;
    }

    sleepOptions.forEach(option => {
        const optionButton = document.createElement("button");

        optionButton.type = "button";
        optionButton.className = "custom-emotion-option";
        optionButton.dataset.value = option.value;
        optionButton.textContent = option.textContent;
        optionButton.setAttribute("role", "option");
        optionButton.setAttribute("aria-selected", "false");

        optionsContainer.appendChild(optionButton);
    });

    syncDreamSleepDropdown();
}


/* ========================================
   SYNC DREAM SLEEP DROPDOWN
======================================== */

function syncDreamSleepDropdown() {
    const select = document.getElementById(
        "dream-sleep-record"
    );

    const label = document.getElementById(
        "dream-sleep-record-label"
    );

    const optionsContainer = document.getElementById(
        "dream-sleep-record-options"
    );

    if (!select || !label || !optionsContainer) return;

    const selectedOption = select.selectedOptions[0];

    label.textContent =
        selectedOption?.value
            ? selectedOption.textContent
            : "請選擇對應的睡眠紀錄";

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


/* ========================================
   OPEN DREAM SLEEP DROPDOWN
======================================== */

function openDreamSleepDropdown() {
    const dropdown = document.getElementById(
        "dream-sleep-record-dropdown"
    );

    const trigger = document.getElementById(
        "dream-sleep-record-trigger"
    );

    const optionsContainer = document.getElementById(
        "dream-sleep-record-options"
    );

    if (!dropdown || !trigger || !optionsContainer) return;

    dropdown.classList.add("open");

    optionsContainer.hidden = false;

    trigger.setAttribute("aria-expanded", "true");
}


/* ========================================
   CLOSE DREAM SLEEP DROPDOWN
======================================== */

function closeDreamSleepDropdown() {
    const dropdown = document.getElementById(
        "dream-sleep-record-dropdown"
    );

    const trigger = document.getElementById(
        "dream-sleep-record-trigger"
    );

    const optionsContainer = document.getElementById(
        "dream-sleep-record-options"
    );

    if (!dropdown || !trigger || !optionsContainer) return;

    dropdown.classList.remove("open");

    optionsContainer.hidden = true;

    trigger.setAttribute("aria-expanded", "false");
}


/* ========================================
   DREAM SEGMENTS
======================================== */

function addDreamSegment(segment = null) {
    const nextOrder = dreamSegments.length + 1;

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


/* ========================================
   RENDER DREAM SEGMENTS
======================================== */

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
   CREATE / UPDATE DREAM
======================================== */

async function handleDreamSubmit(event) {
    event.preventDefault();

    const form = document.getElementById("dream-form");

    if (!form) return;

    const submitButton = form.querySelector('button[type="submit"]');

    if (!submitButton) return;

    const dreamDate = document.getElementById("dream-date").value;

    const sleepRecordId = document.getElementById(
        "dream-sleep-record"
    ).value;

    const content = document.getElementById("dream-content").value.trim();

    if (!dreamDate || !sleepRecordId || !content) {
        showDreamMessage(
            "請填寫夢境日期、關聯睡眠紀錄及夢境內容。",
            "error"
        );

        if (!sleepRecordId) {
            document.getElementById(
                "dream-sleep-record-trigger"
            )?.focus();
        }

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
     * Keep legacy fields for current backend compatibility.
     * The frontend only uses the normal content field.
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

export async function loadDreamRecords() {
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

        const sleepSelect = document.getElementById(
            "dream-sleep-record"
        );

        sleepSelect.value = String(dream.sleep_record_id);

        renderCustomDreamSleepOptions();
        syncDreamSleepDropdown();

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

        closeDreamSleepDropdown();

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
    if (
        !window.confirm(
            "確定要刪除這筆夢境紀錄嗎？刪除後無法復原。"
        )
    ) {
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

(() => {
    "use strict";

    const API_BASE_URL = "http://127.0.0.1:8000";

    let emotions = [];
    let editingEmotionId = null;

    const elements = {};

    document.addEventListener("DOMContentLoaded", initializeEmotionManagement);

    function initializeEmotionManagement() {
        initializeEmotionNavigation();
        initializeEmotionElements();

        if (!elements.form || !elements.list) {
            return;
        }

        elements.form.addEventListener("submit", handleEmotionSubmit);
        elements.form.addEventListener("reset", handleEmotionReset);
        elements.filter.addEventListener("change", renderEmotionList);
        elements.list.addEventListener("click", handleEmotionListClick);

        loadEmotions();
    }

    /* ========================================
       EMOTION PAGE NAVIGATION
    ======================================== */

    function initializeEmotionNavigation() {
        const emotionNav = document.querySelector(
            '.nav-item[data-page="emotions"]'
        );

        const emotionPage = document.getElementById("emotions-page");
        const pageTitle = document.getElementById("page-title");

        if (!emotionNav || !emotionPage) {
            console.error("找不到情緒管理導覽或頁面。");
            return;
        }

        emotionNav.addEventListener("click", event => {
            event.preventDefault();

            const navigationItems = document.querySelectorAll(".nav-item");
            const pages = document.querySelectorAll(".page-content");

            navigationItems.forEach(item => {
                item.classList.remove("active");
            });

            emotionNav.classList.add("active");

            pages.forEach(page => {
                page.hidden = true;
            });

            emotionPage.hidden = false;

            if (pageTitle) {
                pageTitle.textContent = "情緒管理";
            }

            loadEmotions();
        });
    }

    /* ========================================
       ELEMENTS
    ======================================== */

    function initializeEmotionElements() {
        elements.form = document.getElementById("emotion-form");
        elements.formTitle = document.getElementById("emotion-form-title");
        elements.nameInput = document.getElementById("emotion-name");
        elements.scoreInput = document.getElementById("emotion-sentiment-score");
        elements.submitButton = document.getElementById("emotion-form-submit");
        elements.resetButton = document.getElementById("emotion-form-reset");
        elements.message = document.getElementById("emotion-form-message");
        elements.filter = document.getElementById("emotion-status-filter");
        elements.list = document.getElementById("emotion-list");
        elements.count = document.getElementById("emotion-list-count");
    }

    /* ========================================
       API REQUEST
    ======================================== */

    async function apiRequest(endpoint, options = {}) {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                Accept: "application/json",
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...options.headers
            }
        });

        const responseText = await response.text();

        let data = null;

        if (responseText) {
            try {
                data = JSON.parse(responseText);
            } catch {
                data = responseText;
            }
        }

        if (!response.ok) {
            let message = "發生未知錯誤。";

            if (data && typeof data === "object") {
                if (typeof data.detail === "string") {
                    message = data.detail;
                } else if (Array.isArray(data.detail)) {
                    message = data.detail
                        .map(item => item.msg || "資料格式錯誤")
                        .join("；");
                } else if (typeof data.message === "string") {
                    message = data.message;
                }
            }

            const error = new Error(message);
            error.status = response.status;
            throw error;
        }

        return data;
    }

    /* ========================================
       LOAD EMOTIONS
    ======================================== */

    async function loadEmotions() {
        elements.list.innerHTML = `
            <div class="empty-record">
                正在載入情緒資料...
            </div>
        `;

        try {
            const data = await apiRequest(
                "/emotions/?include_inactive=true"
            );

            emotions = Array.isArray(data) ? data : [];

            renderEmotionList();

        } catch (error) {
            console.error("載入情緒資料失敗：", error);

            elements.list.innerHTML = `
                <div class="empty-record">
                    無法載入情緒資料。
                    <br>
                    ${escapeHTML(error.message)}
                </div>
            `;

            updateEmotionCount(0);
        }
    }

    /* ========================================
       RENDER EMOTION LIST
    ======================================== */

    function renderEmotionList() {
        const filterValue = elements.filter.value;

        let filteredEmotions = [...emotions];

        if (filterValue === "active") {
            filteredEmotions = filteredEmotions.filter(
                emotion => emotion.is_active !== false
            );
        } else if (filterValue === "inactive") {
            filteredEmotions = filteredEmotions.filter(
                emotion => emotion.is_active === false
            );
        }

        filteredEmotions.sort((a, b) => a.id - b.id);

        updateEmotionCount(filteredEmotions.length);

        if (filteredEmotions.length === 0) {
            const messages = {
                active: "目前沒有啟用中的情緒。",
                inactive: "目前沒有已停用的情緒。",
                all: "目前尚未建立任何情緒。"
            };

            elements.list.innerHTML = `
                <div class="empty-record">
                    ${messages[filterValue] || messages.all}
                </div>
            `;

            return;
        }

        elements.list.innerHTML = filteredEmotions.map(emotion => {
            const isActive = emotion.is_active !== false;
            const score = Number(emotion.sentiment_score);

            return `
                <article class="emotion-management-item event-card">

                    <div class="emotion-management-info">

                        <div class="emotion-item-header">
                            <h4 class="emotion-item-name">
                                ${escapeHTML(emotion.name)}
                            </h4>

                            <span class="emotion-item-status ${isActive ? "active" : "inactive"}">
                                ${isActive ? "啟用中" : "已停用"}
                            </span>
                        </div>

                        <div class="emotion-item-details">
                            <span>
                                正負向分數：
                                ${formatSentimentScore(score)}
                            </span>

                            <span>
                                ${getSentimentLabel(score)}
                            </span>
                        </div>

                    </div>

                    <div class="emotion-management-actions">

                        <button
                            type="button"
                            class="btn-secondary"
                            data-action="edit"
                            data-id="${emotion.id}"
                        >
                            編輯
                        </button>

                        <button
                            type="button"
                            class="btn-secondary"
                            data-action="toggle"
                            data-id="${emotion.id}"
                        >
                            ${isActive ? "停用" : "啟用"}
                        </button>

                        <button
                            type="button"
                            class="btn-danger"
                            data-action="delete"
                            data-id="${emotion.id}"
                        >
                            刪除
                        </button>

                    </div>

                </article>
            `;
        }).join("");
    }

    function updateEmotionCount(count) {
        elements.count.textContent = `${count} 種情緒`;
    }

    /* ========================================
       CREATE / UPDATE
    ======================================== */

    async function handleEmotionSubmit(event) {
        event.preventDefault();

        clearMessage();

        const name = elements.nameInput.value.trim();
        const sentimentScore = Number(elements.scoreInput.value);

        if (!name) {
            showMessage("請輸入情緒名稱。", "error");
            return;
        }

        if (
            !Number.isFinite(sentimentScore) ||
            sentimentScore < -1 ||
            sentimentScore > 1
        ) {
            showMessage(
                "情緒正負向分數必須介於 -1 到 1 之間。",
                "error"
            );
            return;
        }

        const emotionData = {
            name,
            sentiment_score: sentimentScore
        };

        const isEditing = editingEmotionId !== null;

        const endpoint = isEditing
            ? `/emotions/${editingEmotionId}`
            : "/emotions/";

        setSubmitButtonState(true);

        try {
            await apiRequest(endpoint, {
                method: isEditing ? "PUT" : "POST",
                body: JSON.stringify(emotionData)
            });

            showMessage(
                isEditing ? "情緒修改成功！" : "情緒新增成功！",
                "success"
            );

            resetEmotionForm();
            await loadEmotions();

        } catch (error) {
            console.error("儲存情緒失敗：", error);

            showMessage(
                error.status === 409
                    ? "這個情緒名稱可能已經存在。"
                    : `儲存失敗：${error.message}`,
                "error"
            );

        } finally {
            setSubmitButtonState(false);
        }
    }

    /* ========================================
       EDIT
    ======================================== */

    function editEmotion(emotionId) {
        const emotion = emotions.find(
            item => item.id === emotionId
        );

        if (!emotion) {
            return;
        }

        editingEmotionId = emotion.id;

        elements.nameInput.value = emotion.name;
        elements.scoreInput.value = emotion.sentiment_score;

        elements.formTitle.textContent = "編輯情緒";
        elements.submitButton.textContent = "儲存修改";
        elements.resetButton.textContent = "取消編輯";

        clearMessage();

        elements.form.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    /* ========================================
       ENABLE / DISABLE
    ======================================== */

    async function toggleEmotionStatus(emotionId) {
        const emotion = emotions.find(
            item => item.id === emotionId
        );

        if (!emotion) {
            return;
        }

        const newStatus = emotion.is_active === false;

        const actionText = newStatus ? "啟用" : "停用";

        if (!window.confirm(
            `確定要${actionText}「${emotion.name}」嗎？`
        )) {
            return;
        }

        try {
            await apiRequest(`/emotions/${emotionId}/status`, {
                method: "PATCH",
                body: JSON.stringify({
                    is_active: newStatus
                })
            });

            showMessage(
                `已成功${actionText}「${emotion.name}」。`,
                "success"
            );

            await loadEmotions();

        } catch (error) {
            showMessage(
                `修改狀態失敗：${error.message}`,
                "error"
            );
        }
    }

    /* ========================================
       DELETE
    ======================================== */

    async function deleteEmotion(emotionId) {
        const emotion = emotions.find(
            item => item.id === emotionId
        );

        if (!emotion) {
            return;
        }

        if (!window.confirm(
            `確定要永久刪除「${emotion.name}」嗎？\n\n` +
            "如果這個情緒已被其他紀錄使用，後端可能會拒絕刪除。"
        )) {
            return;
        }

        try {
            await apiRequest(`/emotions/${emotionId}`, {
                method: "DELETE"
            });

            if (editingEmotionId === emotionId) {
                resetEmotionForm();
            }

            showMessage("情緒刪除成功！", "success");

            await loadEmotions();

        } catch (error) {
            showMessage(
                `刪除失敗：${error.message}`,
                "error"
            );
        }
    }

    /* ========================================
       LIST ACTIONS
    ======================================== */

    function handleEmotionListClick(event) {
        const button = event.target.closest("button[data-action]");

        if (!button) {
            return;
        }

        const emotionId = Number(button.dataset.id);

        switch (button.dataset.action) {
            case "edit":
                editEmotion(emotionId);
                break;

            case "toggle":
                toggleEmotionStatus(emotionId);
                break;

            case "delete":
                deleteEmotion(emotionId);
                break;
        }
    }

    /* ========================================
       RESET FORM
    ======================================== */

    function handleEmotionReset() {
        window.setTimeout(resetEmotionForm, 0);
    }

    function resetEmotionForm() {
        editingEmotionId = null;

        elements.form.reset();

        elements.formTitle.textContent = "新增情緒";
        elements.submitButton.textContent = "新增情緒";
        elements.resetButton.textContent = "清除內容";

        elements.scoreInput.value = "0";

        clearMessage();
    }

    /* ========================================
       MESSAGE
    ======================================== */

    function showMessage(message, type = "success") {
        elements.message.textContent = message;
        elements.message.className = `form-message ${type}`;
    }

    function clearMessage() {
        elements.message.textContent = "";
        elements.message.className = "form-message";
    }

    function setSubmitButtonState(isLoading) {
        elements.submitButton.disabled = isLoading;

        if (isLoading) {
            elements.submitButton.textContent = "處理中...";
        } else {
            elements.submitButton.textContent =
                editingEmotionId !== null
                    ? "儲存修改"
                    : "新增情緒";
        }
    }

    /* ========================================
       HELPERS
    ======================================== */

    function formatSentimentScore(score) {
        if (!Number.isFinite(score)) {
            return "0.0";
        }

        return `${score > 0 ? "+" : ""}${score.toFixed(1)}`;
    }

    function getSentimentLabel(score) {
        if (score > 0) return "偏向正面";
        if (score < 0) return "偏向負面";
        return "中性";
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, character => {
            const entities = {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            };

            return entities[character];
        });
    }

})();

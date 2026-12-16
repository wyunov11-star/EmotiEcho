import {
    apiRequest,
    createElement,
    fetchStatistics
} from "./common.js";

/* ========================================
   LONG-TERM STATISTICS
======================================== */

let longTermCharts = [];
let longTermPeriod = "month";
let isStatisticsInitialized = false;


/* ========================================
   INITIALIZATION
======================================== */

export function initializeStatisticsPage() {
    if (isStatisticsInitialized) {
        return;
    }

    const container = document.getElementById("statistics-content");

    if (!container) {
        console.error("找不到長期統計內容容器。");
        return;
    }

    isStatisticsInitialized = true;

    loadLongTermStatistics();
}


/* ========================================
   DATE RANGE HELPERS
======================================== */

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
    return days.map(item => {
        const date = String(item.date).substring(0, 10);
        return date.substring(5);
    });
}


/* ========================================
   CHART HELPERS
======================================== */

function destroyLongTermCharts() {
    longTermCharts.forEach(chart => {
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


/* ========================================
   EMOTION INTENSITY TREND PREPARATION
======================================== */

function collectLongTermEmotions(days, fieldName) {
    const emotionMap = new Map();

    days.forEach(day => {
        const records = day[fieldName] || [];

        records.forEach(record => {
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
        const values = days.map(day => {
            const records = day[fieldName] || [];

            const record = records.find(
                item => Number(item.emotion_id) === emotion.id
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

    days.forEach(day => {
        const review = day.daytime_review;

        if (
            !review ||
            review.emotion_id === null ||
            review.emotion_id === undefined
        ) {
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
        const values = days.map(day => {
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


/* ========================================
   RENDER EMOTION INTENSITY CHARTS
======================================== */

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


/* ========================================
   DAYTIME / NIGHTTIME SENTIMENT
======================================== */

function renderLongTermSentimentChart(container, days) {
    const labels = getLongTermDateLabels(days);

    const daytimeData = days.map(day => {
        if (
            day.daytime_sentiment === null ||
            day.daytime_sentiment === undefined
        ) {
            return null;
        }

        const value = Number(day.daytime_sentiment);

        return Number.isFinite(value) ? value : null;
    });

    const nighttimeData = days.map(day => {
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


/* ========================================
   MONTHLY EMOTION CALENDAR
======================================== */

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

    ["日", "一", "二", "三", "四", "五", "六"].forEach(label => {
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

    days.forEach(day => {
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


/* ========================================
   STATISTICS PERIOD CONTROLS
======================================== */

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


/* ========================================
   WEEKLY SUMMARY HELPERS
======================================== */

function formatWeeklySummaryNumber(value, decimalPlaces = 2) {
    if (
        value === null ||
        value === undefined ||
        !Number.isFinite(Number(value))
    ) {
        return "--";
    }

    return Number(value).toFixed(decimalPlaces);
}


function getWeeklyEventCount(data) {
    const days = data?.days || [];

    return days.reduce((total, day) => {
        const count = Number(day.event_count || 0);

        return total + (
            Number.isFinite(count) ? count : 0
        );
    }, 0);
}


function getWeeklyDateRange(data) {
    if (!data?.week_start || !data?.week_end) {
        return "--";
    }

    return (
        `${formatLongTermDate(data.week_start)} ～ ` +
        `${formatLongTermDate(data.week_end)}`
    );
}


/* ========================================
   WEEKLY SUMMARY CARDS
======================================== */

async function renderLongTermWeeklySummary(container, targetDate) {
    const results = await Promise.allSettled([
        fetchStatistics("/statistics/emotions/weekly", targetDate),
        fetchStatistics("/statistics/sleep/weekly", targetDate),
        fetchStatistics("/statistics/dreams/weekly", targetDate)
    ]);

    const emotionData = results[0].status === "fulfilled"
        ? results[0].value
        : null;

    const sleepData = results[1].status === "fulfilled"
        ? results[1].value
        : null;

    const dreamData = results[2].status === "fulfilled"
        ? results[2].value
        : null;

    const weekRange = getWeeklyDateRange(
        emotionData || sleepData || dreamData
    );

    const section = createElement(
        "section",
        "form-section weekly-summary-section"
    );

    section.appendChild(
        createElement("h3", "", "每週統計摘要")
    );

    section.appendChild(
        createElement(
            "p",
            "form-hint",
            `統計週期：${weekRange}`
        )
    );

    const grid = document.createElement("div");

    grid.style.display = "grid";
    grid.style.gridTemplateColumns = "repeat(auto-fit, minmax(220px, 1fr))";
    grid.style.gap = "16px";

    const sections = [
        {
            title: "每週情緒統計",
            result: results[0],
            fields: [
                {
                    label: "每週平均情緒分數",
                    value: emotionData?.weekly_average_sentiment,
                    formatter: value => formatWeeklySummaryNumber(value, 2)
                },
                {
                    label: "本週事件數量",
                    value: emotionData
                        ? getWeeklyEventCount(emotionData)
                        : null,
                    formatter: value => (
                        value === null || value === undefined
                            ? "--"
                            : String(value)
                    )
                }
            ]
        },
        {
            title: "每週睡眠統計",
            result: results[1],
            fields: [
                {
                    label: "平均每日睡眠時數",
                    value: sleepData?.weekly_average_sleep_duration,
                    formatter: value => {
                        const formatted = formatWeeklySummaryNumber(value, 2);

                        return formatted === "--"
                            ? "--"
                            : `${formatted} 小時`;
                    }
                },
                {
                    label: "平均睡眠品質",
                    value: sleepData?.weekly_average_sleep_quality,
                    formatter: value => formatWeeklySummaryNumber(value, 2)
                }
            ]
        },
        {
            title: "每週夢境統計",
            result: results[2],
            fields: [
                {
                    label: "本週夢境數量",
                    value: dreamData?.total_dreams,
                    formatter: value => (
                        value === null || value === undefined
                            ? "--"
                            : String(value)
                    )
                }
            ]
        }
    ];

    sections.forEach(item => {
        const card = createElement("article", "event-card");

        card.appendChild(
            createElement("h4", "", item.title)
        );

        if (item.result.status === "rejected") {
            console.error(
                `${item.title}載入失敗：`,
                item.result.reason
            );

            card.appendChild(
                createElement(
                    "p",
                    "form-hint",
                    "此項統計目前無法載入。"
                )
            );

        } else {
            item.fields.forEach(field => {
                const value = field.value;

                card.appendChild(
                    createElement(
                        "p",
                        "weekly-summary-detail",
                        `${field.label}：${field.formatter(value)}`
                    )
                );
            });
        }

        grid.appendChild(card);
    });

    section.appendChild(grid);
    container.appendChild(section);
}


/* ========================================
   LOAD LONG-TERM STATISTICS
======================================== */

export async function loadLongTermStatistics(customRange = null) {
    const container = document.getElementById("statistics-content");

    if (!container) {
        console.error("找不到長期統計內容容器。");
        return;
    }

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

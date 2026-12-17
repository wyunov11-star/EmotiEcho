// ========================================
// DASHBOARD
// ========================================

import {
    getLocalDateString,
    getRecentSevenDates,
    fetchStatistics,
    apiRequest,
    setElementText,
    initializeDate
} from "./common.js";


// ========================================
// CHART STATE
// ========================================

let emotionChart = null;


// ========================================
// DASHBOARD INITIALIZATION
// ========================================

export function initializeDashboard() {
    initializeDate();
    initializeEmotionChart();
    loadDashboardData();
}


// ========================================
// LOAD DASHBOARD DATA
// ========================================

export async function loadDashboardData() {
    const targetDate = getLocalDateString();

    const results = await Promise.allSettled([
        fetchStatistics("/statistics/emotions/daily", targetDate),
        fetchStatistics("/statistics/sleep/daily", targetDate),
        fetchStatistics("/statistics/dreams/daily", targetDate)
    ]);

    // Emotion overview
    if (results[0].status === "fulfilled") {
        updateEmotionOverview(results[0].value);
    } else {
        console.error("載入本日情緒資料失敗：", results[0].reason);
        setElementText("main-emotion", "載入失敗");
        setElementText("main-emotion-description", "--");
        setElementText("event-count", "--");
    }

    // Sleep overview
    if (results[1].status === "fulfilled") {
        updateSleepOverview(results[1].value);
    } else {
        console.error("載入本日睡眠資料失敗：", results[1].reason);
        setElementText("sleep-duration", "--");
    }

    // Dream overview
    if (results[2].status === "fulfilled") {
        updateDreamOverview(results[2].value);
    } else {
        console.error("載入本日夢境資料失敗：", results[2].reason);
        setElementText("dream-count", "--");
    }

    await loadEmotionTrend();
}


// ========================================
// UPDATE EMOTION OVERVIEW
// ========================================

function updateEmotionOverview(data) {
    const mainEmotion = data?.main_emotion;

    let emotionName = "尚無資料";

    if (typeof mainEmotion === "string") {
        emotionName = mainEmotion;
    } else if (mainEmotion && typeof mainEmotion === "object") {
        emotionName =
            mainEmotion.name ||
            mainEmotion.emotion_name ||
            "尚無資料";
    }

    setElementText("main-emotion", emotionName);
    setElementText("event-count", data?.event_count ?? 0);

    updateEmotionDescription(data, emotionName);
}


// ========================================
// UPDATE EMOTION DESCRIPTION
// ========================================

function updateEmotionDescription(data, emotionName) {
    const descriptionElement = document.getElementById(
        "main-emotion-description"
    );

    if (!descriptionElement) return;

    // No emotion records
    if (!emotionName || emotionName === "尚無資料") {
        descriptionElement.textContent = "等待情緒紀錄";
        return;
    }

    const sentiment = data?.final_sentiment;

    // Emotion exists but sentiment is unavailable
    if (
        sentiment === null ||
        sentiment === undefined ||
        sentiment === "" ||
        !Number.isFinite(Number(sentiment))
    ) {
        descriptionElement.textContent = "已記錄本日情緒";
        return;
    }

    const score = Number(sentiment);
    const formattedScore =
        score > 0
            ? `+${score.toFixed(2)}`
            : score.toFixed(2);

    if (score > 0) {
        descriptionElement.textContent =
            `整體偏向正面（${formattedScore}）`;
    } else if (score < 0) {
        descriptionElement.textContent =
            `整體偏向負面（${formattedScore}）`;
    } else {
        descriptionElement.textContent =
            `整體偏向中性（${formattedScore}）`;
    }
}


// ========================================
// UPDATE SLEEP OVERVIEW
// ========================================

function updateSleepOverview(data) {
    const duration = data?.total_sleep_duration;

    if (
        duration !== null &&
        duration !== undefined &&
        duration !== "" &&
        Number.isFinite(Number(duration))
    ) {
        setElementText(
            "sleep-duration",
            `${Number(duration).toFixed(2)} 小時`
        );
    } else {
        setElementText("sleep-duration", "--");
    }
}


// ========================================
// UPDATE DREAM OVERVIEW
// ========================================

function updateDreamOverview(data) {
    setElementText("dream-count", data?.dream_count ?? 0);
}


// ========================================
// LOAD SEVEN-DAY DAYTIME / NIGHTTIME TREND
// ========================================

export async function loadEmotionTrend() {
    if (!emotionChart) return;

    const dates = getRecentSevenDates();

    const startDate = dates[0];
    const endDate = dates[dates.length - 1];

    try {
        const result = await apiRequest(
            `/statistics/charts/trend?start_date=${encodeURIComponent(startDate)}&end_date=${encodeURIComponent(endDate)}`
        );

        const trendDays = Array.isArray(result?.days)
            ? result.days
            : [];

        const trendMap = new Map(
            trendDays.map(item => [
                String(item.date).substring(0, 10),
                item
            ])
        );

        const labels = [];
        const daytimeValues = [];
        const nighttimeValues = [];

        dates.forEach(date => {
            labels.push(
                date.substring(5).replace("-", "/")
            );

            const dayData = trendMap.get(date);

            daytimeValues.push(
                getValidSentiment(dayData?.daytime_sentiment)
            );

            nighttimeValues.push(
                getValidSentiment(dayData?.nighttime_sentiment)
            );
        });

        emotionChart.data.labels = labels;

        emotionChart.data.datasets[0].data = daytimeValues;
        emotionChart.data.datasets[1].data = nighttimeValues;

        emotionChart.update();

        const hasData = [
            ...daytimeValues,
            ...nighttimeValues
        ].some(value => value !== null);

        const emptyMessage = document.getElementById("chart-empty");

        if (emptyMessage) {
            emptyMessage.style.display = hasData ? "none" : "block";
        }

    } catch (error) {
        console.error("載入晝夜情緒趨勢失敗：", error);

        emotionChart.data.datasets[0].data =
            dates.map(() => null);

        emotionChart.data.datasets[1].data =
            dates.map(() => null);

        emotionChart.update();

        const emptyMessage = document.getElementById("chart-empty");

        if (emptyMessage) {
            emptyMessage.style.display = "block";
        }
    }
}


// ========================================
// VALIDATE SENTIMENT VALUE
// ========================================

function getValidSentiment(value) {
    if (
        value === null ||
        value === undefined ||
        value === "" ||
        !Number.isFinite(Number(value))
    ) {
        return null;
    }

    return Number(value);
}


// ========================================
// EMOTION CHART
// ========================================

export function initializeEmotionChart() {
    const canvas = document.getElementById("emotion-chart");
    const emptyMessage = document.getElementById("chart-empty");

    if (!canvas) return;

    if (typeof Chart === "undefined") {
        console.error("Chart.js 尚未載入。");

        if (emptyMessage) {
            emptyMessage.style.display = "block";
        }

        return;
    }

    if (emotionChart) {
        emotionChart.destroy();
        emotionChart = null;
    }

    if (emptyMessage) {
        emptyMessage.style.display = "block";
    }

    // Positive / negative emotion zones
    const emotionZones = {
        id: "emotionZones",

        beforeDraw(chart) {
            const { ctx, chartArea, scales } = chart;

            if (!chartArea || !scales.y) return;

            const zeroY = scales.y.getPixelForValue(0);

            ctx.save();

            // Positive zone
            ctx.fillStyle = "rgba(105, 190, 135, 0.08)";
            ctx.fillRect(
                chartArea.left,
                chartArea.top,
                chartArea.right - chartArea.left,
                zeroY - chartArea.top
            );

            // Negative zone
            ctx.fillStyle = "rgba(220, 110, 110, 0.08)";
            ctx.fillRect(
                chartArea.left,
                zeroY,
                chartArea.right - chartArea.left,
                chartArea.bottom - zeroY
            );

            // Zero line
            ctx.beginPath();
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = "rgba(110, 110, 110, 0.55)";
            ctx.lineWidth = 1;

            ctx.moveTo(chartArea.left, zeroY);
            ctx.lineTo(chartArea.right, zeroY);

            ctx.stroke();
            ctx.restore();
        }
    };

    emotionChart = new Chart(canvas, {
        type: "line",

        data: {
            labels: [],

            datasets: [
                {
                    label: "日間情緒",
                    data: [],

                    borderColor: "#8064B5",
                    backgroundColor: "rgba(128, 100, 181, 0.10)",

                    borderWidth: 3,
                    tension: 0.35,
                    fill: false,

                    pointRadius: 5,
                    pointBackgroundColor: "#8064B5",
                    pointBorderColor: "#FFFFFF",
                    pointBorderWidth: 2,
                    pointHoverRadius: 7,

                    spanGaps: false
                },
                {
                    label: "夜間情緒",
                    data: [],

                    borderColor: "#D69AB8",
                    backgroundColor: "rgba(214, 154, 184, 0.10)",

                    borderWidth: 3,
                    tension: 0.35,
                    fill: false,

                    pointRadius: 5,
                    pointBackgroundColor: "#D69AB8",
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

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    display: true,
                    position: "bottom",
                    labels: {
                        usePointStyle: true,
                        pointStyle: "circle",
                        padding: 18
                    }
                },

                tooltip: {
                    callbacks: {
                        label(context) {
                            const value = context.raw;
                            const label = context.dataset.label;

                            if (value === null || value === undefined) {
                                return `${label}：尚無紀錄`;
                            }

                            return `${label}：${Number(value).toFixed(2)}`;
                        }
                    }
                }
            },

            scales: {
                x: {
                    title: {
                        display: true,
                        text: "日期"
                    }
                },

                y: {
                    min: -1,
                    max: 1,

                    ticks: {
                        stepSize: 0.5
                    },

                    title: {
                        display: true,
                        text: "情緒正負向程度"
                    }
                }
            }
        },

        plugins: [emotionZones]
    });
}

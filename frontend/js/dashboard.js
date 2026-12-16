
// ========================================
// DASHBOARD
// ========================================

import {
    getLocalDateString,
    getRecentSevenDates,
    fetchStatistics,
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
// LOAD SEVEN-DAY EMOTION TREND
// ========================================

export async function loadEmotionTrend() {
    if (!emotionChart) return;

    const dates = getRecentSevenDates();

    const results = await Promise.allSettled(
        dates.map(date =>
            fetchStatistics("/statistics/emotions/daily", date)
        )
    );

    const labels = [];
    const values = [];

    results.forEach((result, index) => {
        const date = dates[index];

        labels.push(date.substring(5).replace("-", "/"));

        if (result.status !== "fulfilled") {
            console.error(
                `載入 ${date} 情緒趨勢失敗：`,
                result.reason
            );

            values.push(null);
            return;
        }

        const sentiment = result.value?.final_sentiment;

        if (
            sentiment === null ||
            sentiment === undefined ||
            sentiment === "" ||
            !Number.isFinite(Number(sentiment))
        ) {
            values.push(null);
            return;
        }

        values.push(Number(sentiment));
    });

    emotionChart.data.labels = labels;
    emotionChart.data.datasets[0].data = values;
    emotionChart.update();

    const hasData = values.some(value => value !== null);

    const emptyMessage = document.getElementById("chart-empty");

    if (emptyMessage) {
        emptyMessage.style.display = hasData ? "none" : "block";
    }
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

            interaction: {
                intersect: false,
                mode: "index"
            },

            plugins: {
                legend: {
                    display: false
                },

                tooltip: {
                    callbacks: {
                        label(context) {
                            const value = context.raw;

                            if (value === null || value === undefined) {
                                return "尚無情緒紀錄";
                            }

                            return `情緒分數：${Number(value).toFixed(2)}`;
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
                        text: "情緒分數"
                    }
                }
            }
        },

        plugins: [emotionZones]
    });
}

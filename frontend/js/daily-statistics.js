// ========================================
// DAILY STATISTICS
// ========================================

import {
    apiRequest,
    getLocalDateString,
    formatDate
} from "./common.js";


// ========================================
// DAILY STATISTICS STATE
// ========================================

const DAILY_STATISTICS_ENDPOINT = "/statistics/charts/daily";

const dailyCharts = {
    daytimeEmotion: null,
    nighttimeEmotion: null,
    sentiment: null
};

let dailyStatisticsInitialized = false;
let dailyStatisticsLoading = false;


// ========================================
// COLOR PALETTE
// ========================================

const chartColors = [
    "#8064B5",
    "#E69AAB",
    "#75A9C8",
    "#E6B66D",
    "#82B99A",
    "#A58BCB",
    "#D68F72",
    "#7E9BB8",
    "#B78BA8",
    "#A5A16E"
];


// ========================================
// DOM HELPERS
// ========================================

function createElement(
    tagName,
    className = "",
    textContent = ""
) {
    const element = document.createElement(tagName);

    if (className) {
        element.className = className;
    }

    if (textContent !== undefined && textContent !== null) {
        element.textContent = textContent;
    }

    return element;
}


function getStatisticsElements() {
    return {
        dateInput: document.getElementById("daily-statistics-date"),
        content: document.getElementById("daily-statistics-content")
    };
}


function showStatisticsMessage(message, className = "empty-record") {
    const { content } = getStatisticsElements();

    if (!content) return;

    destroyDailyCharts();

    content.replaceChildren(
        createElement("div", className, message)
    );
}


// ========================================
// CHART CLEANUP
// ========================================

function destroyDailyCharts() {
    Object.keys(dailyCharts).forEach(key => {
        if (dailyCharts[key]) {
            dailyCharts[key].destroy();
            dailyCharts[key] = null;
        }
    });
}


// ========================================
// FORMAT FUNCTIONS
// ========================================

function formatTime(value) {
    if (!value) return "--:--";

    const text = String(value);

    const match = text.match(/(?:T|\s)(\d{2}):(\d{2})/);

    if (match) {
        return `${match[1]}:${match[2]}`;
    }

    return text.substring(0, 5);
}


function timeToMinutes(value) {
    if (!value) return null;

    const match = String(value).match(/^(\d{2}):(\d{2})$/);

    if (!match) return null;

    const hours = Number(match[1]);
    const minutes = Number(match[2]);

    if (
        hours < 0 ||
        hours > 24 ||
        minutes < 0 ||
        minutes > 59 ||
        (hours === 24 && minutes !== 0)
    ) {
        return null;
    }

    return hours * 60 + minutes;
}


function getEventTimeMinutes(value) {
    if (!value) return null;

    const date = new Date(value);

    if (!Number.isNaN(date.getTime())) {
        return date.getHours() * 60 + date.getMinutes();
    }

    const time = formatTime(value);

    return timeToMinutes(time);
}


function formatSentiment(value) {
    if (value === null || value === undefined) {
        return "無資料";
    }

    return Number(value).toFixed(2);
}


function formatSignedSentiment(value) {
    if (value === null || value === undefined) {
        return "未評估";
    }

    const score = Number(value);

    if (!Number.isFinite(score)) {
        return "未評估";
    }

    const sign = score > 0 ? "+" : "";

    return `${sign}${score.toFixed(2)}`;
}


function getColor(index) {
    return chartColors[index % chartColors.length];
}


// ========================================
// CHART CARD CREATION
// ========================================

function createChartCard(
    title,
    description,
    canvasId
) {
    const card = createElement(
        "article",
        "daily-statistics-card"
    );

    const heading = createElement("h3", "", title);

    const hint = createElement(
        "p",
        "form-hint",
        description
    );

    const chartWrapper = createElement("div");

    chartWrapper.style.position = "relative";
    chartWrapper.style.width = "100%";
    chartWrapper.style.height = "300px";

    const canvas = createElement("canvas");
    canvas.id = canvasId;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", title);

    const emptyMessage = createElement(
        "p",
        "statistics-empty",
        "目前沒有可呈現的資料。"
    );

    emptyMessage.hidden = true;

    chartWrapper.appendChild(canvas);
    card.appendChild(heading);
    card.appendChild(hint);
    card.appendChild(chartWrapper);
    card.appendChild(emptyMessage);

    return {
        card,
        canvas,
        emptyMessage
    };
}


// ========================================
// CREATE DAILY STATISTICS LAYOUT
// ========================================

function createDailyStatisticsLayout() {
    const { content } = getStatisticsElements();

    if (!content) return null;

    destroyDailyCharts();

    content.replaceChildren();

    const grid = createElement(
        "div",
        "daily-statistics-grid"
    );

    const daytimeCard = createChartCard(
        "日間事件情緒強度曲線",
        "依照日常事件發生時間，呈現不同情緒的強度變化。",
        "daily-daytime-emotion-chart"
    );

    const nighttimeCard = createChartCard(
        "夜間夢境片段情緒強度曲線",
        "依照夢境及片段順序，呈現各種情緒的強度變化。",
        "daily-nighttime-emotion-chart"
    );

    const sentimentCard = createChartCard(
        "日間事件正負向程度",
        "呈現每筆日常事件的情緒正負向分數，0 代表中性。",
        "daily-sentiment-chart"
    );

    grid.appendChild(daytimeCard.card);
    grid.appendChild(nighttimeCard.card);
    grid.appendChild(sentimentCard.card);

    const timelineCard = createElement(
        "article",
        "daily-statistics-card daily-timeline-card"
    );

    timelineCard.appendChild(
        createElement("h3", "", "24 小時生活時間軸")
    );

    timelineCard.appendChild(
        createElement(
            "p",
            "form-hint",
            "整合日常事件、睡眠及夢境紀錄，觀察一天中的情緒與生活軌跡。"
        )
    );

    const timelineContainer = createElement(
        "div",
        "daily-timeline-container"
    );

    timelineContainer.id = "daily-timeline-container";

    timelineCard.appendChild(timelineContainer);

    content.appendChild(grid);
    content.appendChild(timelineCard);

    return {
        daytimeCard,
        nighttimeCard,
        sentimentCard,
        timelineContainer
    };
}


// ========================================
// CHART COMMON OPTIONS
// ========================================

function getCommonChartOptions(yAxisTitle) {
    return {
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
                    pointStyle: "circle",
                    padding: 16,
                    color: "#655878",
                    font: {
                        family: "Noto Sans TC",
                        size: 11
                    }
                }
            },

            tooltip: {
                backgroundColor: "#40345F",
                titleFont: {
                    family: "Noto Sans TC"
                },
                bodyFont: {
                    family: "Noto Sans TC"
                },
                padding: 12
            }
        },

        scales: {
            x: {
                grid: {
                    color: "rgba(128, 100, 181, 0.08)"
                },

                ticks: {
                    color: "#82758F",
                    font: {
                        family: "Noto Sans TC",
                        size: 10
                    }
                }
            },

            y: {
                title: {
                    display: true,
                    text: yAxisTitle,
                    color: "#655878",
                    font: {
                        family: "Noto Sans TC",
                        size: 11
                    }
                },

                grid: {
                    color: "rgba(128, 100, 181, 0.10)"
                },

                ticks: {
                    color: "#82758F",
                    font: {
                        family: "Noto Sans TC",
                        size: 10
                    }
                }
            }
        }
    };
}


// ========================================
// CHART 1
// DAYTIME EMOTION INTENSITY CURVE
// ========================================

function renderDaytimeEmotionChart(data, card) {
    const events = Array.isArray(data?.events)
        ? data.events
        : [];

    const emotionSeries = Array.isArray(data?.emotion_series)
        ? data.emotion_series
        : [];

    if (!events.length || !emotionSeries.length) {
        card.emptyMessage.hidden = false;
        return;
    }

    const labels = events.map(event => {
        return formatTime(event.event_time);
    });

    const datasets = emotionSeries.map((emotion, index) => {
        const values = events.map(event => {
            const emotionValues = Array.isArray(event.emotion_values)
                ? event.emotion_values
                : [];

            const matchedEmotion = emotionValues.find(item => {
                return Number(item.emotion_id) === Number(emotion.emotion_id);
            });

            return matchedEmotion
                ? Number(matchedEmotion.intensity)
                : null;
        });

        return {
            label: emotion.emotion_name,
            data: values,
            borderColor: getColor(index),
            backgroundColor: getColor(index),
            borderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.25,
            spanGaps: false
        };
    });

    const commonOptions = getCommonChartOptions("情緒強度");

    const chart = new Chart(
        card.canvas.getContext("2d"),
        {
            type: "line",

            data: {
                labels,
                datasets
            },

            options: {
                ...commonOptions,

                scales: {
                    ...commonOptions.scales,

                    y: {
                        ...commonOptions.scales.y,
                        min: 0,
                        max: 10,
                        ticks: {
                            stepSize: 1,
                            color: "#82758F"
                        }
                    }
                },

                plugins: {
                    ...commonOptions.plugins,

                    tooltip: {
                        ...commonOptions.plugins.tooltip,

                        callbacks: {
                            title(items) {
                                const index = items[0]?.dataIndex;

                                return events[index]?.title || "日常事件";
                            }
                        }
                    }
                }
            }
        }
    );

    dailyCharts.daytimeEmotion = chart;
}


// ========================================
// CHART 2
// NIGHTTIME DREAM EMOTION INTENSITY CURVE
// ========================================

function renderNighttimeEmotionChart(data, card) {
    const dreams = Array.isArray(data?.dreams)
        ? data.dreams
        : [];

    const emotionSeries = Array.isArray(data?.emotion_series)
        ? data.emotion_series
        : [];

    if (!dreams.length || !emotionSeries.length) {
        card.emptyMessage.hidden = false;
        return;
    }

    const segments = [];

    dreams.forEach((dream, dreamIndex) => {
        const dreamSegments = Array.isArray(dream.segments)
            ? dream.segments
            : [];

        dreamSegments.forEach(segment => {
            segments.push({
                ...segment,
                dreamIndex: dreamIndex + 1
            });
        });
    });

    if (!segments.length) {
        card.emptyMessage.hidden = false;
        return;
    }

    const labels = segments.map(segment => {
        return `夢境 ${segment.dreamIndex}・片段 ${segment.segment_order}`;
    });

    const datasets = emotionSeries.map((emotion, index) => {
        const values = segments.map(segment => {
            const emotionValues = Array.isArray(segment.emotion_values)
                ? segment.emotion_values
                : [];

            const matchedEmotion = emotionValues.find(item => {
                return Number(item.emotion_id) === Number(emotion.emotion_id);
            });

            return matchedEmotion
                ? Number(matchedEmotion.intensity)
                : null;
        });

        return {
            label: emotion.emotion_name,
            data: values,
            borderColor: getColor(index),
            backgroundColor: getColor(index),
            borderWidth: 2,
            pointRadius: 4,
            pointHoverRadius: 6,
            tension: 0.25,
            spanGaps: false
        };
    });

    const commonOptions = getCommonChartOptions("情緒強度");

    dailyCharts.nighttimeEmotion = new Chart(
        card.canvas.getContext("2d"),
        {
            type: "line",

            data: {
                labels,
                datasets
            },

            options: {
                ...commonOptions,

                scales: {
                    ...commonOptions.scales,

                    y: {
                        ...commonOptions.scales.y,
                        min: 0,
                        max: 10,
                        ticks: {
                            stepSize: 1,
                            color: "#82758F"
                        }
                    }
                },

                plugins: {
                    ...commonOptions.plugins,

                    tooltip: {
                        ...commonOptions.plugins.tooltip,

                        callbacks: {
                            afterTitle(items) {
                                const index = items[0]?.dataIndex;

                                return segments[index]?.sentiment_score === null ||
                                    segments[index]?.sentiment_score === undefined
                                    ? "片段正負向：無資料"
                                    : `片段正負向：${formatSentiment(
                                        segments[index].sentiment_score
                                    )}`;
                            }
                        }
                    }
                }
            }
        }
    );
}


// ========================================
// CHART 3
// SENTIMENT DISTRIBUTION
// ========================================

function renderSentimentChart(data, card) {
    const events = Array.isArray(data?.events)
        ? data.events
        : [];

    if (!events.length) {
        card.emptyMessage.hidden = false;
        return;
    }

    const labels = events.map(event => {
        return formatTime(event.event_time);
    });

    const scores = events.map(event => {
        return Number(event.sentiment_score);
    });

    const commonOptions = getCommonChartOptions("正負向程度");

    dailyCharts.sentiment = new Chart(
        card.canvas.getContext("2d"),
        {
            type: "line",

            data: {
                labels,

                datasets: [
                    {
                        label: "事件情緒正負向",
                        data: scores,
                        borderColor: "#8064B5",
                        backgroundColor: "rgba(128, 100, 181, 0.12)",
                        borderWidth: 2,
                        pointRadius: 5,
                        pointHoverRadius: 7,
                        tension: 0,
                        fill: true
                    },

                    {
                        label: "中性基準線",
                        data: labels.map(() => 0),
                        borderColor: "#A9A0B5",
                        borderWidth: 1.5,
                        borderDash: [6, 5],
                        pointRadius: 0,
                        fill: false
                    }
                ]
            },

            options: {
                ...commonOptions,

                scales: {
                    ...commonOptions.scales,

                    y: {
                        ...commonOptions.scales.y,
                        min: -1,
                        max: 1,

                        ticks: {
                            stepSize: 0.2,
                            color: "#82758F"
                        }
                    }
                },

                plugins: {
                    ...commonOptions.plugins,

                    tooltip: {
                        ...commonOptions.plugins.tooltip,

                        callbacks: {
                            title(items) {
                                const index = items[0]?.dataIndex;

                                return events[index]?.title || "日常事件";
                            },

                            label(context) {
                                return `${context.dataset.label}：${Number(
                                    context.raw
                                ).toFixed(2)}`;
                            }
                        }
                    }
                }
            }
        }
    );
}


// ========================================
// CHART 4
// 24-HOUR TIMELINE
// ========================================

function createTimelineTrack(title, className = "") {
    const section = createElement(
        "div",
        `daily-timeline-section ${className}`.trim()
    );

    section.appendChild(
        createElement("h4", "daily-timeline-title", title)
    );

    const track = createElement(
        "div",
        "daily-timeline-track"
    );

    section.appendChild(track);

    return {
        section,
        track
    };
}


function createTimelineAxis() {
    const axis = createElement(
        "div",
        "daily-timeline-axis"
    );

    const labels = [
        { text: "00:00", position: 0 },
        { text: "06:00", position: 25 },
        { text: "12:00", position: 50 },
        { text: "18:00", position: 75 },
        { text: "24:00", position: 100 }
    ];

    labels.forEach(item => {
        const label = createElement(
            "span",
            "daily-timeline-axis-label",
            item.text
        );

        label.style.left = `${item.position}%`;

        axis.appendChild(label);
    });

    return axis;
}


// ========================================
// TIMELINE INFORMATION HELPERS
// ========================================

function createTimelineInfo(
    primaryText,
    secondaryText,
    className = ""
) {
    const info = createElement(
        "div",
        `daily-timeline-info ${className}`.trim()
    );

    const primary = createElement(
        "span",
        "daily-timeline-info-primary",
        primaryText
    );

    const secondary = createElement(
        "span",
        "daily-timeline-info-secondary",
        secondaryText
    );

    info.appendChild(primary);
    info.appendChild(secondary);

    return info;
}


// ========================================
// TIMELINE EVENTS
// ========================================

function renderTimelineEvents(events, track) {
    if (!events.length) {
        track.appendChild(
            createElement(
                "p",
                "daily-timeline-empty",
                "本日沒有日常事件紀錄。"
            )
        );

        return;
    }

    const validEvents = events
        .map(event => ({
            event,
            minutes: getEventTimeMinutes(event.event_time)
        }))
        .filter(item => {
            return item.minutes !== null && item.minutes < 1440;
        })
        .sort((a, b) => a.minutes - b.minutes);

    if (!validEvents.length) {
        track.appendChild(
            createElement(
                "p",
                "daily-timeline-empty",
                "目前沒有可呈現的事件時間。"
            )
        );

        return;
    }

    // 每一列記錄目前最右側標籤的位置。
    // 新事件若會與該列標籤重疊，就改放到下一列。
    const lanes = [];

    const trackWidth = track.clientWidth;

    validEvents.forEach(({ event, minutes }) => {
        const marker = createElement(
            "div",
            "daily-timeline-event-marker"
        );

        const sentiment = formatSignedSentiment(
            event.sentiment_score
        );

        const eventTitle = event.title || "日常事件";

        const primaryText =
            `${formatTime(event.event_time)} ${eventTitle}`;

        marker.dataset.tooltip =
            `${formatTime(event.event_time)}｜${eventTitle}｜${sentiment}`;

        const dot = createElement(
            "span",
            "daily-timeline-event-dot"
        );

        const info = createTimelineInfo(
            primaryText,
            sentiment
        );

        marker.appendChild(dot);
        marker.appendChild(info);

        const position = (minutes / 1440) * 100;

        marker.style.left = `${position}%`;
        marker.style.top = "12px";

        // 先暫時放入 DOM，取得實際標籤寬度。
        track.appendChild(marker);

        const markerWidth = marker.offsetWidth;
        const anchorX = trackWidth * (minutes / 1440);

        // 靠近右側時，將標籤向左展開，避免超出時間軸。
        const alignRight =
            anchorX + markerWidth > trackWidth;

        marker.style.transform = alignRight
            ? "translateX(calc(-100% + 3px))"
            : "translateX(-3px)";

        const leftEdge = alignRight
            ? Math.max(0, anchorX - markerWidth)
            : anchorX - 3;

        const rightEdge = alignRight
            ? anchorX + 3
            : anchorX + markerWidth - 3;

        const spacing = 8;

        // 尋找不會與其他事件標籤重疊的列。
        let laneIndex = lanes.findIndex(lane => {
            return leftEdge >= lane.rightEdge + spacing;
        });

        if (laneIndex === -1) {
            laneIndex = lanes.length;

            lanes.push({
                rightEdge: rightEdge
            });
        } else {
            lanes[laneIndex].rightEdge = rightEdge;
        }

        marker.style.top = `${12 + laneIndex * 42}px`;
    });

    // 根據實際使用的列數增加高度，避免事件被下方區域遮擋。
    const requiredHeight = 24 + lanes.length * 42;

    track.style.minHeight = `${Math.max(
        95,
        requiredHeight
    )}px`;
}


// ========================================
// TIMELINE SLEEP RECORDS
// ========================================

function renderTimelineSleepRecords(sleepRecords, track) {
    if (!sleepRecords.length) {
        track.appendChild(
            createElement(
                "p",
                "daily-timeline-empty",
                "本日沒有與睡眠時段重疊的紀錄。"
            )
        );

        return;
    }

    sleepRecords.forEach(record => {
        const start = timeToMinutes(record.display_start);
        const end = timeToMinutes(record.display_end);

        if (
            start === null ||
            end === null ||
            end <= start
        ) {
            return;
        }

        const bar = createElement(
            "div",
            "daily-timeline-sleep-bar"
        );

        bar.style.left = `${(start / 1440) * 100}%`;
        bar.style.width = `${((end - start) / 1440) * 100}%`;

        const quality =
            record.sleep_quality === null ||
            record.sleep_quality === undefined
                ? "未評分"
                : `${record.sleep_quality}/10`;

        bar.title =
            `睡眠 ${record.display_start}–${record.display_end}｜睡眠品質：${quality}`;

        const info = createTimelineInfo(
            `${record.display_start}–${record.display_end}`,
            `睡眠品質：${quality}`,
            "daily-timeline-sleep-info"
        );

        bar.appendChild(info);
        track.appendChild(bar);
    });
}


// ========================================
// TIMELINE DREAMS
// ========================================

function renderTimelineDreams(dreams, track) {
    if (!dreams.length) {
        track.appendChild(
            createElement(
                "p",
                "daily-timeline-empty",
                "本日沒有夢境紀錄。"
            )
        );

        return;
    }

    const list = createElement(
        "div",
        "daily-timeline-dream-list"
    );

    dreams.forEach((dream, index) => {
        const chip = createElement(
            "div",
            "daily-timeline-dream-chip"
        );

        const sentiment = formatSignedSentiment(
            dream.dream_sentiment
        );

        const info = createTimelineInfo(
            `夢境 ${index + 1}`,
            sentiment
        );

        chip.title =
            `夢境 ${index + 1}｜${sentiment}`;

        chip.appendChild(info);

        list.appendChild(chip);
    });

    track.appendChild(list);
}


// ========================================
// RENDER DAILY TIMELINE
// ========================================

function renderDailyTimeline(data, container) {
    const events = Array.isArray(data?.events)
        ? data.events
        : [];

    const sleepRecords = Array.isArray(data?.sleep_records)
        ? data.sleep_records
        : [];

    const dreams = Array.isArray(data?.dreams)
        ? data.dreams
        : [];

    container.replaceChildren();

    const axis = createTimelineAxis();

    container.appendChild(axis);

    const eventTrack = createTimelineTrack(
        "日常事件",
        "event-track"
    );

    const sleepTrack = createTimelineTrack(
        "睡眠時段",
        "sleep-track"
    );

    const dreamTrack = createTimelineTrack(
        "夢境紀錄",
        "dream-track"
    );

    renderTimelineEvents(events, eventTrack.track);

    renderTimelineSleepRecords(
        sleepRecords,
        sleepTrack.track
    );

    renderTimelineDreams(
        dreams,
        dreamTrack.track
    );

    container.appendChild(eventTrack.section);
    container.appendChild(sleepTrack.section);
    container.appendChild(dreamTrack.section);

    container.appendChild(
        createElement(
            "p",
            "daily-timeline-note",
            "※ 夢境僅依關聯睡眠紀錄呈現，不代表夢境實際發生時間。"
        )
    );
}


// ========================================
// RESIZE CHARTS WHEN PAGE BECOMES VISIBLE
// ========================================

function initializeChartResize() {
    document.addEventListener("click", event => {
        const navItem = event.target.closest(
            '.nav-item[data-page="daily-statistics"]'
        );

        if (!navItem) return;

        requestAnimationFrame(() => {
            Object.values(dailyCharts).forEach(chart => {
                if (chart) {
                    chart.resize();
                }
            });
        });
    });
}


// ========================================
// LOAD DAILY STATISTICS
// ========================================

export async function loadDailyStatistics() {
    const { dateInput } = getStatisticsElements();

    if (!dateInput) {
        console.warn("Daily statistics date input not found.");
        return;
    }

    const targetDate = dateInput.value;

    if (!targetDate) {
        showStatisticsMessage("請先選擇分析日期。");
        return;
    }

    if (dailyStatisticsLoading) return;

    dailyStatisticsLoading = true;

    showStatisticsMessage("每日統計資料載入中...");

    try {
        const data = await apiRequest(
            `${DAILY_STATISTICS_ENDPOINT}?target_date=${encodeURIComponent(
                targetDate
            )}`
        );

        const layout = createDailyStatisticsLayout();

        if (!layout) return;

        renderDaytimeEmotionChart(
            data?.daytime_emotion_curve,
            layout.daytimeCard
        );

        renderNighttimeEmotionChart(
            data?.nighttime_emotion_curve,
            layout.nighttimeCard
        );

        renderSentimentChart(
            data?.sentiment_distribution,
            layout.sentimentCard
        );

        renderDailyTimeline(
            data?.daily_timeline,
            layout.timelineContainer
        );

    } catch (error) {
        console.error("Failed to load daily statistics:", error);

        showStatisticsMessage(
            `每日統計資料載入失敗：${error.message}`
        );

    } finally {
        dailyStatisticsLoading = false;
    }
}


// ========================================
// INITIALIZE DAILY STATISTICS
// ========================================

export async function initializeDailyStatistics() {
    if (dailyStatisticsInitialized) return;

    const { dateInput } = getStatisticsElements();

    if (!dateInput) {
        console.warn("Daily statistics elements not found.");
        return;
    }

    dailyStatisticsInitialized = true;

    if (!dateInput.value) {
        dateInput.value = getLocalDateString();
    }

    dateInput.addEventListener("change", () => {
        loadDailyStatistics();
    });

    initializeChartResize();

    await loadDailyStatistics();
}

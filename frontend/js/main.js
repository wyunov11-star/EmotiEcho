import { initializeNavigation } from "./navigation.js";
import { initializeDashboard } from "./dashboard.js";
import { initializeEvents } from "./events.js";
import { initializeReviewPage } from "./review.js";
import {
    initializeDreamForm,
    loadDreamRecords
} from "./dreams.js";
import {
    initializeSleepForm,
    loadSleepRecords,
    loadSleepOptions
} from "./sleep.js";
import { initializeEmotionManagement } from "./emotion.js";
import { initializeDailyStatistics } from "./daily-statistics.js";
import { initializeStatisticsPage } from "./statistics.js";
import { initializeTimePickers } from "./time-picker.js";


// ========================================
// APPLICATION INITIALIZATION
// ========================================

async function initializeApp() {
    console.log("EmotiEcho is initializing...");

    const initializers = [
        {
            name: "Navigation",
            initialize: initializeNavigation
        },
        {
            name: "Time Pickers",
            initialize: initializeTimePickers
        },
        {
            name: "Dashboard",
            initialize: initializeDashboard
        },
        {
            name: "Daily Events",
            initialize: initializeEvents
        },
        {
            name: "Daytime Review",
            initialize: initializeReviewPage
        },
        {
            name: "Dream Records",
            initialize: async () => {
                await initializeDreamForm();
                await loadDreamRecords();
            }
        },
        {
            name: "Sleep Records",
            initialize: async () => {
                initializeSleepForm();
                await loadSleepRecords();
                await loadSleepOptions();
            }
        },
        {
            name: "Emotion Management",
            initialize: initializeEmotionManagement
        },
        {
            name: "Daily Statistics",
            initialize: initializeDailyStatistics
        },
        {
            name: "Long-term Statistics",
            initialize: initializeStatisticsPage
        }
    ];

    for (const item of initializers) {
        try {
            await item.initialize();

            console.log(
                `${item.name} initialized successfully.`
            );

        } catch (error) {
            console.error(
                `Failed to initialize ${item.name}:`,
                error
            );
        }
    }

    console.log("EmotiEcho initialization completed.");
}


// ========================================
// DOM READY
// ========================================

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeApp, {
        once: true
    });
} else {
    initializeApp();
}

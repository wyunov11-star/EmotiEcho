
/* ========================================
   NAVIGATION
======================================== */

const pageTitles = {
    dashboard: "首頁儀表板",
    events: "日常事件",
    review: "日間回顧",
    dreams: "夢境紀錄",
    sleep: "睡眠紀錄",
    emotions: "情緒管理",
    "daily-statistics": "每日統計",
    statistics: "長期統計"
};


/* ----------------------------------------
   Switch Page
---------------------------------------- */

export function switchPage(pageName) {
    const targetPage = document.getElementById(`${pageName}-page`);
    const targetNavItem = document.querySelector(
        `.nav-item[data-page="${pageName}"]`
    );

    if (!targetPage || !targetNavItem) {
        console.warn(`Page not found: ${pageName}`);
        return;
    }

    // Hide all pages
    document.querySelectorAll(".page-content").forEach(page => {
        page.hidden = true;
    });

    // Show selected page
    targetPage.hidden = false;

    // Update navigation active state
    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.remove("active");
    });

    targetNavItem.classList.add("active");

    // Update page title
    const pageTitle = document.getElementById("page-title");

    if (pageTitle) {
        pageTitle.textContent = pageTitles[pageName] || "EmotiEcho";
    }
}


/* ----------------------------------------
   Initialize Navigation
---------------------------------------- */

export function initializeNavigation() {
    const navigationItems = document.querySelectorAll(".nav-item");

    if (!navigationItems.length) {
        console.warn("Navigation items not found.");
        return;
    }

    navigationItems.forEach(item => {
        item.addEventListener("click", event => {
            event.preventDefault();

            const pageName = item.dataset.page;

            switchPage(pageName);
        });
    });

    // Initialize default page
    switchPage("dashboard");
}

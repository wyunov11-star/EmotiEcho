/* ========================================
   TIME PICKER
======================================== */

function populateTimeOptions(hourSelect, minuteSelect) {
    if (!hourSelect || !minuteSelect) return;

    hourSelect.replaceChildren();
    minuteSelect.replaceChildren();

    const hourPlaceholder = document.createElement("option");
    hourPlaceholder.value = "";
    hourPlaceholder.textContent = "時";
    hourSelect.appendChild(hourPlaceholder);

    const minutePlaceholder = document.createElement("option");
    minutePlaceholder.value = "";
    minutePlaceholder.textContent = "分";
    minuteSelect.appendChild(minutePlaceholder);

    for (let hour = 0; hour < 24; hour++) {
        const option = document.createElement("option");
        option.value = String(hour).padStart(2, "0");
        option.textContent = String(hour).padStart(2, "0");
        hourSelect.appendChild(option);
    }

    for (let minute = 0; minute < 60; minute++) {
        const option = document.createElement("option");
        option.value = String(minute).padStart(2, "0");
        option.textContent = String(minute).padStart(2, "0");
        minuteSelect.appendChild(option);
    }
}

function initializeTimePicker({
    pickerId,
    inputId,
    hourId,
    minuteId,
    applyId
}) {
    const picker = document.getElementById(pickerId);
    const input = document.getElementById(inputId);
    const hourSelect = document.getElementById(hourId);
    const minuteSelect = document.getElementById(minuteId);
    const applyButton = document.getElementById(applyId);

    if (!picker || !input || !hourSelect || !minuteSelect || !applyButton) {
        return;
    }

    populateTimeOptions(hourSelect, minuteSelect);

    picker.addEventListener("toggle", () => {
        if (!picker.open) return;

        const match = input.value.match(/^([01]\d|2[0-3]):([0-5]\d)$/);

        hourSelect.value = match ? match[1] : "";
        minuteSelect.value = match ? match[2] : "";
    });

    applyButton.addEventListener("click", () => {
        const hour = hourSelect.value;
        const minute = minuteSelect.value;

        if (hour === "" || minute === "") return;

        input.value = `${hour}:${minute}`;

        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));

        picker.open = false;
    });
}


/* ========================================
   INITIALIZE ALL TIME PICKERS
======================================== */

export function initializeTimePickers() {
    initializeTimePicker({
        pickerId: "event-time-picker",
        inputId: "event-time",
        hourId: "event-time-hour",
        minuteId: "event-time-minute",
        applyId: "event-time-apply"
    });

    initializeTimePicker({
        pickerId: "sleep-start-picker",
        inputId: "sleep-start-time",
        hourId: "sleep-start-hour",
        minuteId: "sleep-start-minute",
        applyId: "sleep-start-apply"
    });

    initializeTimePicker({
        pickerId: "sleep-end-picker",
        inputId: "sleep-end-time",
        hourId: "sleep-end-hour",
        minuteId: "sleep-end-minute",
        applyId: "sleep-end-apply"
    });
}

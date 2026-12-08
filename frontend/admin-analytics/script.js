
"use strict";

/*
=========================================================
CampusConnect — Admin Analytics Dashboard
File: frontend/admin-analytics/script.js
=========================================================

Uses:
GET /api/events/
GET /api/events/pending

The registrations and attendance totals are calculated only
when the returned event data includes those counts.

IMPORTANT:
Confirm the login page path and token storage keys match
your existing login implementation.
*/

const API_BASE_URL = "http://localhost:5000/api";

const API = {
    events: `${API_BASE_URL}/events?limit=100`,
    pendingEvents: `${API_BASE_URL}/events/pending`,
    adminDashboard: `${API_BASE_URL}/admin/dashboard`,
    popularEvents: `${API_BASE_URL}/admin/popular-events`,
    eventAnalytics: (eventId) => `${API_BASE_URL}/analytics/event/${encodeURIComponent(eventId)}`
};

const state = {
    events: [],
    pendingEvents: []
};

/* =====================================================
   1. INITIALIZATION
===================================================== */

document.addEventListener("DOMContentLoaded", initializeDashboard);

async function initializeDashboard() {
    setCurrentYear();
    loadAdminProfile();
    setupLogout();
    setupRefreshButton();

    await loadAnalytics();
}

/* =====================================================
   2. GENERAL HELPERS
===================================================== */

function getElement(id) {
    return document.getElementById(id);
}

function createElement(tag, className = "", text = "") {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    element.textContent = String(text ?? "");

    return element;
}

function getToken() {
    return (
        localStorage.getItem("token") ||
        sessionStorage.getItem("token") ||
        localStorage.getItem("authToken") ||
        sessionStorage.getItem("authToken")
    );
}

function getAuthHeaders() {
    const headers = {
        Accept: "application/json"
    };

    const token = getToken();

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    return headers;
}

function setCurrentYear() {
    const element = getElement("current-year");

    if (element) {
        element.textContent = new Date().getFullYear();
    }
}

function showMessage(message, type = "info") {
    const element = getElement("page-message");

    if (!element) return;

    element.textContent = message;
    element.className = `message ${type}`;
    element.hidden = false;
}

function clearMessage() {
    const element = getElement("page-message");

    if (!element) return;

    element.textContent = "";
    element.hidden = true;
}

function formatDate(value) {
    if (!value) return "Not specified";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not specified";
    }

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function normalizeStatus(value) {
    return String(value || "unknown")
        .trim()
        .toLowerCase()
        .replace(/[\s-]+/g, "_");
}

function getStatusLabel(value) {
    return normalizeStatus(value)
        .replace(/_/g, " ")
        .replace(/\b\w/g, letter => letter.toUpperCase());
}

function getStatusClass(value) {
    const status = normalizeStatus(value);

    if (
        ["approved", "completed", "scheduled", "present"]
            .includes(status)
    ) {
        return "approved";
    }

    if (
        ["pending", "awaiting_approval"]
            .includes(status)
    ) {
        return "pending";
    }

    if (
        ["rejected", "cancelled", "canceled"]
            .includes(status)
    ) {
        return "rejected";
    }

    return "other";
}

function getArray(response, possibleKeys = []) {
    if (Array.isArray(response)) {
        return response;
    }

    if (!response || typeof response !== "object") {
        return [];
    }

    for (const key of possibleKeys) {
        if (Array.isArray(response[key])) {
            return response[key];
        }
    }

    if (Array.isArray(response.data)) {
        return response.data;
    }

    if (response.data && typeof response.data === "object") {
        for (const key of possibleKeys) {
            if (Array.isArray(response.data[key])) {
                return response.data[key];
            }
        }
    }

    return [];
}

function getNumber(object, keys) {
    for (const key of keys) {
        const value = object?.[key];

        if (
            value !== undefined &&
            value !== null &&
            value !== "" &&
            Number.isFinite(Number(value))
        ) {
            return Number(value);
        }
    }

    return null;
}

function getEventTitle(event) {
    return event?.title || event?.name || "Untitled event";
}

function getEventCategory(event) {
    return event?.category || "Uncategorized";
}

function getRegistrationCount(event) {
    return getNumber(event, [
        "registrationCount",
        "registrationsCount",
        "totalRegistrations",
        "registration_count",
        "registrations"
    ]);
}

function getAttendanceCount(event) {
    return getNumber(event, [
        "attendanceCount",
        "attendeesCount",
        "totalAttendance",
        "totalAttendees",
        "attendance_count",
        "attendees"
    ]);
}

/* =====================================================
   3. AUTHENTICATION AND API REQUESTS
===================================================== */

function checkLogin() {
    if (!getToken()) {
        showMessage(
            "Login token not found. Please log in before opening Admin Analytics.",
            "error"
        );

        return false;
    }

    return true;
}


async function apiRequest(url, method = "GET", body = null) {
    const headers = {
        Accept: "application/json"
    };

    const token = getToken();

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    if (body !== null) {
        headers["Content-Type"] = "application/json";
    }

    let response;

    try {
        response = await fetch(url, {
            method,
            headers,
            ...(body !== null ? { body: JSON.stringify(body) } : {})
        });
    } catch {
        throw new Error(
            "Cannot connect to the backend. Check that your server is running."
        );
    }

    const text = await response.text();

    let data = null;

    if (text) {
        try {
            data = JSON.parse(text);
        } catch {
            data = { message: text };
        }
    }

    if (response.status === 401) {
        clearAuthData();
        window.location.href = LOGIN_PAGE;
        throw new Error("Session expired. Please log in again.");
    }

    if (!response.ok) {
        const error = new Error(
            data?.message ||
            data?.error ||
            `Request failed (${response.status})`
        );

        error.status = response.status;
        throw error;
    }

    return data;
}

function clearAuthData() {
    [
        "token",
        "authToken",
        "accessToken",
        "userToken",
        "user",
        "currentUser"
    ].forEach(key => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
    });
}

/* =====================================================
   4. ADMIN PROFILE
===================================================== */

function loadAdminProfile() {
    let user = null;

    for (const key of ["user", "currentUser"]) {
        const stored =
            localStorage.getItem(key) ||
            sessionStorage.getItem(key);

        if (!stored) continue;

        try {
            user = JSON.parse(stored);

            if (user && typeof user === "object") {
                break;
            }
        } catch {
            user = null;
        }
    }

    const name =
        user?.name ||
        user?.fullName ||
        user?.username ||
        "Administrator";

    const role = user?.role || "Admin";

    const nameElement = getElement("admin-name");
    const roleElement = getElement("admin-role");
    const avatarElement = getElement("admin-avatar");

    if (nameElement) {
        nameElement.textContent = name;
    }

    if (roleElement) {
        roleElement.textContent = role;
    }

    if (avatarElement) {
        avatarElement.textContent = name.charAt(0).toUpperCase();
    }
}

/* =====================================================
   5. REFRESH BUTTON
===================================================== */

function setupRefreshButton() {
    const button = getElement("refresh-button");

    if (!button) return;

    button.addEventListener("click", async () => {
        button.disabled = true;
        button.textContent = "Refreshing...";

        try {
            await loadAnalytics();
        } finally {
            button.disabled = false;
            button.textContent = "↻ Refresh Data";
        }
    });
}

/* =====================================================
   6. LOAD ANALYTICS
===================================================== */

async function loadAnalytics() {
    clearMessage();

    if (!checkLogin()) return;

    showLoadingState();

    const results = await Promise.allSettled([
        apiRequest(API.events),
        apiRequest(API.pendingEvents),
        apiRequest(API.adminDashboard),
        apiRequest(API.popularEvents)
    ]);

    const eventsResult = results[0];
    const pendingResult = results[1];
    const dashboardResult = results[2];
    const popularResult = results[3];

    let failures = 0;

    if (eventsResult.status === "fulfilled") {
        state.events = getArray(eventsResult.value, [
            "events",
            "results"
        ]);

        renderDashboardStats(state.events, null);
        const popularEvents = popularResult?.status === "fulfilled"
            ? getArray(popularResult.value, ["events"]).map(item =>
                item?.event ? { ...item.event, registrationCount: item.registrationCount } : item
            ).filter(Boolean)
            : [];
        renderPopularEvents(popularEvents.length ? popularEvents : state.events);

        const chartCandidates = state.events.slice(0, 6);
        const analyticsResults = await Promise.allSettled(
            chartCandidates.map(ev => ev?._id ? apiRequest(API.eventAnalytics(ev._id)) : Promise.resolve(null))
        );
        const enrichedChartEvents = chartCandidates.map((ev, idx) => {
            const res = analyticsResults[idx];
            if (res?.status === "fulfilled" && res.value?.analytics) {
                return {
                    ...ev,
                    registrationCount: res.value.analytics.totalRegistrations,
                    attendanceCount: res.value.analytics.totalAttendance
                };
            }
            return ev;
        });
        renderPerformanceChart(enrichedChartEvents);
        renderEventStatusChart(state.events);

        if (dashboardResult?.status === "fulfilled" && dashboardResult.value) {
            if (dashboardResult.value.totalEvents != null) {
                updateStat("total-events", dashboardResult.value.totalEvents);
            }
            if (dashboardResult.value.totalRegistrations != null) {
                updateStat("total-registrations", dashboardResult.value.totalRegistrations);
            }
            if (dashboardResult.value.totalAttendance != null) {
                updateStat("total-attendance", dashboardResult.value.totalAttendance);
            }
        }
    } else {
        failures++;

        console.error(
            "Events API error:",
            eventsResult.reason
        );

        state.events = [];

        renderStatsUnavailable();
        renderPopularEvents([]);
        renderPerformanceChart([]);
        renderEventStatusChart([]);
    }

    if (pendingResult.status === "fulfilled") {
        state.pendingEvents = getArray(pendingResult.value, [
            "events",
            "pendingEvents",
            "results"
        ]);

        renderPendingEvents(state.pendingEvents);
        updatePendingCount(state.pendingEvents.length);
    } else {
        failures++;

        console.error(
            "Pending events API error:",
            pendingResult.reason
        );

        state.pendingEvents = [];

        renderPendingEvents([]);
        updatePendingCount(0);
    }

    if (failures === 0) {
        showMessage(
            "Analytics data loaded successfully.",
            "success"
        );
    } else {
        showMessage(
            `${failures} API request(s) failed. Check the browser console and Network tab for the exact backend error.`,
            "error"
        );
    }
}

function showLoadingState() {
    updateStat("total-events", "Loading...");
    updateStat("pending-events", "Loading...");
    updateStat("total-registrations", "—");
    updateStat("total-attendance", "—");

    const popularBody = getElement("popular-events-body");
    const pendingBody = getElement("pending-events-body");

    if (popularBody) {
        popularBody.replaceChildren();

        const row = createElement("tr");
        const cell = createElement(
            "td",
            "empty-state",
            "Loading events..."
        );

        cell.colSpan = 4;
        row.appendChild(cell);
        popularBody.appendChild(row);
    }

    if (pendingBody) {
        pendingBody.replaceChildren();

        const row = createElement("tr");
        const cell = createElement(
            "td",
            "empty-state",
            "Loading pending events..."
        );

        cell.colSpan = 5;
        row.appendChild(cell);
        pendingBody.appendChild(row);
    }
}

/* =====================================================
   7. DASHBOARD STATISTICS
===================================================== */

function updateStat(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent = String(value);
    }
}

function renderStatsUnavailable() {
    updateStat("total-events", "—");
    updateStat("pending-events", "—");
    updateStat("total-registrations", "—");
    updateStat("total-attendance", "—");
}

function renderDashboardStats(events, pendingEvents) {
    updateStat("total-events", events.length);

    if (Array.isArray(pendingEvents)) {
        updateStat("pending-events", pendingEvents.length);
    } else {
        const pendingCount = events.filter(event =>
            normalizeStatus(event.approvalStatus) === "pending"
        ).length;

        updateStat("pending-events", pendingCount);
    }

    /*
      Do not invent registration/attendance totals.
      These fields are not guaranteed by the event list API.
    */
    const registrationCounts = events.map(getRegistrationCount);
    const attendanceCounts = events.map(getAttendanceCount);

    const allRegistrationCountsAvailable =
        events.length > 0 &&
        registrationCounts.every(value => value !== null);

    const allAttendanceCountsAvailable =
        events.length > 0 &&
        attendanceCounts.every(value => value !== null);

    updateStat(
        "total-registrations",
        allRegistrationCountsAvailable
            ? registrationCounts.reduce((sum, value) => sum + value, 0)
            : "—"
    );

    updateStat(
        "total-attendance",
        allAttendanceCountsAvailable
            ? attendanceCounts.reduce((sum, value) => sum + value, 0)
            : "—"
    );
}

/* =====================================================
   8. POPULAR EVENTS TABLE
===================================================== */

function renderPopularEvents(events) {
    const tbody = getElement("popular-events-body");

    if (!tbody) return;

    tbody.replaceChildren();

    if (!events.length) {
        const row = createElement("tr");
        const cell = createElement(
            "td",
            "empty-state",
            "No events were returned by the API."
        );

        cell.colSpan = 4;
        row.appendChild(cell);
        tbody.appendChild(row);
        return;
    }

    const sortedEvents = [...events].sort((a, b) => {
        const countA = getRegistrationCount(a);
        const countB = getRegistrationCount(b);

        if (countA === null && countB === null) return 0;
        if (countA === null) return 1;
        if (countB === null) return -1;

        return countB - countA;
    });

    sortedEvents.slice(0, 10).forEach(event => {
        const row = createElement("tr");

        const titleCell = createElement(
            "td",
            "event-name",
            getEventTitle(event)
        );

        const categoryCell = createElement(
            "td",
            "",
            getEventCategory(event)
        );

        const registrationCount = getRegistrationCount(event);

        const registrationCell = createElement(
            "td",
            "",
            registrationCount === null ? "—" : registrationCount
        );

        const status =
            event.approvalStatus ||
            event.status ||
            "Unknown";

        const statusCell = createElement("td");

        statusCell.appendChild(
            createElement(
                "span",
                `status-badge ${getStatusClass(status)}`,
                getStatusLabel(status)
            )
        );

        row.append(
            titleCell,
            categoryCell,
            registrationCell,
            statusCell
        );

        tbody.appendChild(row);
    });
}

/* =====================================================
   9. PENDING EVENTS TABLE
===================================================== */


function renderPendingEvents(events) {
    const tbody = $("pending-events-body");

    if (!tbody) return;

    tbody.replaceChildren();

    if (!events.length) {
        renderTableMessage(
            "pending-events-body",
            6,
            "No pending events were returned."
        );
        return;
    }

    events.forEach(event => {
        const row = createElement("tr");

        const title = createElement(
            "td",
            "event-name",
            eventTitle(event)
        );

        const category = createElement(
            "td",
            "",
            eventCategory(event)
        );

        const date = createElement(
            "td",
            "",
            formatDate(event.date)
        );

        const venue = createElement(
            "td",
            "",
            event.venue || "Not specified"
        );

        const status = createElement("td");

        status.appendChild(
            createElement(
                "span",
                `status-badge ${statusClass(event.approvalStatus || "pending")}`,
                statusLabel(event.approvalStatus || "pending")
            )
        );

        const actions = createElement("td");
        actions.className = "approval-actions";

        const approveButton = createElement(
            "button",
            "button button-primary",
            "Approve"
        );

        const rejectButton = createElement(
            "button",
            "button button-danger",
            "Reject"
        );

        approveButton.type = "button";
        rejectButton.type = "button";

        approveButton.addEventListener("click", () => {
            reviewEvent(event._id, "approve");
        });

        rejectButton.addEventListener("click", () => {
            reviewEvent(event._id, "reject");
        });

        actions.append(approveButton, rejectButton);

        row.append(
            title,
            category,
            date,
            venue,
            status,
            actions
        );

        tbody.appendChild(row);
    });
}


async function reviewEvent(eventId, action) {
    const actionName = action === "approve" ? "approve" : "reject";

    if (!confirm(`Are you sure you want to ${actionName} this event?`)) {
        return;
    }

    try {
        const data = await apiRequest(
            `${API_BASE_URL}/events/${eventId}/${action}`,
            "PATCH"
        );

        showMessage(
            data.message || `Event ${actionName}d successfully.`,
            "success"
        );

        await loadAnalytics();

    } catch (error) {
        console.error("Event approval error:", error);

        showMessage(error.message, "error");
    }
}



function updatePendingCount(count) {
    const element = getElement("pending-count");

    if (element) {
        element.textContent = String(count);
    }

    updateStat("pending-events", count);
}

/* =====================================================
   10. EVENT PERFORMANCE CHART
===================================================== */

function renderPerformanceChart(events) {
    const container = getElement("performance-chart");

    if (!container) return;

    container.replaceChildren();

    const chartEvents = events.slice(0, 6);

    if (!chartEvents.length) {
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "No event performance data is available."
            )
        );

        return;
    }

    const registrationCounts = chartEvents
        .map(getRegistrationCount)
        .filter(value => value !== null);

    const attendanceCounts = chartEvents
        .map(getAttendanceCount)
        .filter(value => value !== null);

    const maxValue = Math.max(
        1,
        ...registrationCounts,
        ...attendanceCounts
    );

    chartEvents.forEach(event => {
        const row = createElement("div", "chart-row");

        const label = createElement(
            "div",
            "chart-label",
            getEventTitle(event)
        );

        label.title = getEventTitle(event);

        const group = createElement("div", "bar-group");

        const registrations = getRegistrationCount(event);
        const attendance = getAttendanceCount(event);

        if (registrations === null && attendance === null) {
            group.appendChild(
                createElement(
                    "div",
                    "bar-value",
                    "Counts unavailable"
                )
            );
        } else {
            if (registrations !== null) {
                group.appendChild(
                    createBar(
                        "registrations",
                        registrations,
                        maxValue,
                        "Registrations"
                    )
                );
            }

            if (attendance !== null) {
                group.appendChild(
                    createBar(
                        "attendance",
                        attendance,
                        maxValue,
                        "Attendance"
                    )
                );
            }
        }

        row.append(label, group);
        container.appendChild(row);
    });
}

function createBar(type, value, maxValue, label) {
    const wrapper = createElement("div", "bar-item");

    const track = createElement("div", "bar-track");
    track.setAttribute("role", "img");
    track.setAttribute("aria-label", `${label}: ${value}`);

    const fill = createElement("div", `bar-fill ${type}`);

    const percentage = Math.max(
        0,
        Math.min(100, (value / maxValue) * 100)
    );

    fill.style.width = `${percentage}%`;

    track.appendChild(fill);

    const valueLabel = createElement(
        "div",
        "bar-value",
        `${label}: ${value}`
    );

    wrapper.append(track, valueLabel);

    return wrapper;
}

/* =====================================================
   11. EVENT STATUS CHART
===================================================== */

function renderEventStatusChart(events) {
    const container = getElement("status-chart");

    if (!container) return;

    container.replaceChildren();

    if (!events.length) {
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "No event status data is available."
            )
        );

        return;
    }

    const counts = {};

    events.forEach(event => {
        const status = normalizeStatus(
            event.approvalStatus || event.status || "unknown"
        );

        counts[status] = (counts[status] || 0) + 1;
    });

    const total = events.length;

    Object.entries(counts).forEach(([status, count]) => {
        container.appendChild(
            createStatusRow(status, count, total)
        );
    });
}

function createStatusRow(status, count, total) {
    const row = createElement("div", "status-row");

    const heading = createElement("div", "status-heading");

    heading.append(
        createElement("span", "", getStatusLabel(status)),
        createElement("strong", "", count)
    );

    const track = createElement("div", "status-track");

    const fill = createElement(
        "div",
        `status-fill ${getStatusClass(status)}`
    );

    const percentage = total > 0
        ? Math.max(0, Math.min(100, (count / total) * 100))
        : 0;

    fill.style.width = `${percentage}%`;

    track.appendChild(fill);
    row.append(heading, track);

    return row;
}

/* =====================================================
   12. LOGOUT
===================================================== */

function setupLogout() {
    const button = getElement("logout-button");

    if (!button) return;

    button.addEventListener("click", () => {
        const confirmed = window.confirm(
            "Are you sure you want to log out?"
        );

        if (!confirmed) return;

        clearAuthData();

        /*
          Change this path if your login page is somewhere else.
          This assumes frontend/login/index.html.
        */
        window.location.href = "../login/index.html";
    });
}


let facultyClubs = [];

async function loadFacultyClubs() {
    const container = $("clubs-container");

    if (!container) return;

    container.textContent = "Loading clubs...";

    try {
        const data = await apiRequest(
            `${API_BASE_URL}/faculty/clubs`
        );

        facultyClubs = data.clubs || [];

        container.replaceChildren();

        if (!facultyClubs.length) {
            container.textContent = "No clubs assigned to this faculty account.";
            return;
        }

        facultyClubs.forEach(club => {
            const card = createElement("div", "club-card");

            const heading = createElement("h3", "", club.name);

            const description = createElement(
                "p",
                "",
                club.description || "No description"
            );

            const category = createElement(
                "p",
                "",
                `Category: ${club.category || "N/A"}`
            );

            const president = createElement(
                "p",
                "",
                club.president
                    ? `President: ${club.president.name} (${club.president.email})`
                    : "No president appointed"
            );

            const studentInput = createElement("input");
            studentInput.type = "text";
            studentInput.placeholder = "Enter student's MongoDB User ID";

            const appointButton = createElement(
                "button",
                "button button-primary",
                "Appoint President"
            );

            appointButton.type = "button";

            appointButton.addEventListener("click", () => {
                appointClubPresident(club._id, studentInput.value.trim());
            });

            const removeButton = createElement(
                "button",
                "button button-danger",
                "Remove President"
            );

            removeButton.type = "button";
            removeButton.disabled = !club.president;

            removeButton.addEventListener("click", () => {
                removeClubPresident(club._id);
            });

            const historyButton = createElement(
                "button",
                "button button-secondary",
                "View President History"
            );

            historyButton.type = "button";

            historyButton.addEventListener("click", () => {
                loadPresidentHistory(club._id);
            });

            card.append(
                heading,
                description,
                category,
                president,
                studentInput,
                appointButton,
                removeButton,
                historyButton
            );

            container.appendChild(card);
        });

    } catch (error) {
        container.textContent = error.message;
        showMessage(error.message, "error");
    }
}

async function createClub(event) {
    event.preventDefault();

    const club = {
        name: $("club-name").value.trim(),
        description: $("club-description").value.trim(),
        category: $("club-category").value.trim()
    };

    try {
        const data = await apiRequest(
            `${API_BASE_URL}/faculty/clubs`,
            "POST",
            club
        );

        showMessage(data.message || "Club created successfully.");

        $("create-club-form").reset();

        await loadFacultyClubs();

    } catch (error) {
        showMessage(error.message, "error");
    }
}

async function appointClubPresident(clubId, studentId) {
    if (!studentId) {
        showMessage("Enter a valid student's MongoDB User ID.", "error");
        return;
    }

    if (!confirm("Appoint this student as club president?")) return;

    try {
        const data = await apiRequest(
            `${API_BASE_URL}/faculty/clubs/${clubId}/appoint-president`,
            "POST",
            { studentId }
        );

        showMessage(
            `${data.message}. President ID: ${data.president?.presidentId || "Created"}`
        );

        await loadFacultyClubs();

    } catch (error) {
        showMessage(error.message, "error");
    }
}

async function removeClubPresident(clubId) {
    if (!confirm("Remove the current club president?")) return;

    try {
        const data = await apiRequest(
            `${API_BASE_URL}/faculty/clubs/${clubId}/remove-president`,
            "DELETE"
        );

        showMessage(data.message || "President removed successfully.");

        await loadFacultyClubs();

    } catch (error) {
        showMessage(error.message, "error");
    }
}

async function loadPresidentHistory(clubId) {
    const container = $("president-history-container");

    if (!container) return;

    container.textContent = "Loading president history...";

    try {
        const data = await apiRequest(
            `${API_BASE_URL}/faculty/clubs/${clubId}/president-history`
        );

        container.replaceChildren();

        const heading = createElement(
            "h3",
            "",
            `President History - ${data.club?.name || "Club"}`
        );

        container.appendChild(heading);

        if (!data.history?.length) {
            container.appendChild(
                createElement("p", "", "No appointment history found.")
            );
            return;
        }

        data.history.forEach(item => {
            const student = item.student || {};

            const entry = createElement("div", "data-card");

            entry.appendChild(
                createElement(
                    "strong",
                    "",
                    student.name || "Unknown student"
                )
            );

            entry.appendChild(
                createElement(
                    "p",
                    "",
                    `President ID: ${item.presidentId || "N/A"}`
                )
            );

            entry.appendChild(
                createElement(
                    "p",
                    "",
                    `Status: ${item.status || "Unknown"}`
                )
            );

            entry.appendChild(
                createElement(
                    "p",
                    "",
                    `Appointed: ${formatDate(item.appointedAt)}`
                )
            );

            entry.appendChild(
                createElement(
                    "p",
                    "",
                    `Removed: ${formatDate(item.removedAt)}`
                )
            );

            container.appendChild(entry);
        });

    } catch (error) {
        container.textContent = error.message;
    }
}

// Connect the faculty management controls.
document.addEventListener("DOMContentLoaded", () => {
    $("create-club-form")?.addEventListener(
        "submit",
        createClub
    );

    $("refresh-clubs-button")?.addEventListener(
        "click",
        loadFacultyClubs
    );

    const role = getStoredUser()?.role;

    // Faculty-only API: don't call this as a dean or superadmin.
    if (role === "faculty") {
        loadFacultyClubs();
    }
});


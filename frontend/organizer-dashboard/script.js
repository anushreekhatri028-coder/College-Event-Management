
const API_BASE_URL = "http://localhost:5000/api";

// ========================================
// 1. GLOBAL VARIABLES
// ========================================

let token = localStorage.getItem("token") ||
            localStorage.getItem("authToken");

let currentUser =
    JSON.parse(localStorage.getItem("user") || "null") ||
    JSON.parse(localStorage.getItem("currentUser") || "null");

let events = [];
let organizerClubId = null;
let qrExpiryTime = null;
let qrTimer = null;

// ========================================
// 2. COMMON API FUNCTION
// ========================================

async function apiRequest(endpoint, method = "GET", body = null) {
    const options = {
        method,
        headers: {
            "Authorization": `Bearer ${token}`,
            "Content-Type": "application/json"
        }
    };

    if (body) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, options);

    let data = {};

    try {
        data = await response.json();
    } catch (error) {
        data = {};
    }

    if (!response.ok) {
        throw new Error(data.message || `Request failed (${response.status})`);
    }

    return data;
}

// ========================================
// 3. AUTHENTICATION
// ========================================

function checkLogin() {
    if (!token) {
        window.location.href = "../login/index.html";
        return false;
    }

    if (currentUser && currentUser.role !== "organizer") {
        alert("You are not authorized to access the Organizer Dashboard.");
        window.location.href = "../login/index.html";
        return false;
    }

    return true;
}

function displayOrganizerName() {
    const nameElement = document.getElementById("organizerName");

    if (nameElement) {
        nameElement.textContent = currentUser?.name || "Organizer";
    }
}

function logout() {
    localStorage.removeItem("token");
    localStorage.removeItem("authToken");
    localStorage.removeItem("user");
    localStorage.removeItem("currentUser");

    window.location.href = "../login/index.html";
}

// ========================================
// 4. MESSAGE DISPLAY
// ========================================

function showMessage(message, type = "success") {
    const messageElement = document.getElementById("message");

    if (!messageElement) {
        alert(message);
        return;
    }

    messageElement.textContent = message;
    messageElement.className = `message ${type}`;
    messageElement.style.display = "block";

    setTimeout(() => {
        messageElement.style.display = "none";
    }, 4000);
}

// ========================================
// 5. FIND ORGANIZER'S CLUB
// ========================================

function getClubIdFromUser() {
    if (!currentUser) return null;

    // Try common club fields in saved user data.
    const possibleClub =
        currentUser.club ||
        currentUser.assignedClub ||
        currentUser.clubId;

    if (typeof possibleClub === "string") {
        return possibleClub;
    }

    if (possibleClub && typeof possibleClub === "object") {
        return possibleClub._id || possibleClub.id || null;
    }

    return null;
}

function getClubIdFromEvents() {
    for (const event of events) {
        if (event.club) {
            if (typeof event.club === "string") {
                return event.club;
            }

            if (typeof event.club === "object") {
                return event.club._id || event.club.id || null;
            }
        }
    }

    return null;
}

function findOrganizerClubId() {
    organizerClubId =
        getClubIdFromUser() ||
        getClubIdFromEvents();

    return organizerClubId;
}

// ========================================
// 6. LOAD ORGANIZER EVENTS
// ========================================

async function loadEvents() {
    const eventsList = document.getElementById("eventsList");

    if (eventsList) {
        eventsList.innerHTML = "<p>Loading events...</p>";
    }

    try {
        const data = await apiRequest("/events");

        events = data.events || [];

        findOrganizerClubId();

        displayEvents();
        populateEventDropdowns();
        updateDashboardStats();

    } catch (error) {
        console.error("Load events error:", error);

        if (eventsList) {
            eventsList.innerHTML =
                `<p class="error">${error.message}</p>`;
        }

        showMessage(error.message, "error");
    }
}

// ========================================
// 7. DISPLAY EVENTS
// ========================================

function displayEvents() {
    const eventsList = document.getElementById("eventsList");

    if (!eventsList) return;

    if (events.length === 0) {
        eventsList.innerHTML = "<p>You have not created any events yet.</p>";
        return;
    }

    eventsList.innerHTML = events.map(event => {
        const eventId = event._id;

        const date = event.date
            ? new Date(event.date).toLocaleString()
            : "Date not available";

        const clubName =
            typeof event.club === "object"
                ? event.club?.name || "Your club"
                : "Your club";

        return `
            <div class="event-card">
                <div class="event-card-header">
                    <h3>${escapeHTML(event.title)}</h3>
                    <span class="status ${escapeHTML(event.status || event.approvalStatus || "pending")}">
                        ${escapeHTML(event.status || event.approvalStatus || "pending")}
                    </span>
                </div>

                <p>${escapeHTML(event.description || "")}</p>

                <p><strong>Date:</strong> ${date}</p>
                <p><strong>Venue:</strong> ${escapeHTML(event.venue || "")}</p>
                <p><strong>Category:</strong> ${escapeHTML(event.category || "")}</p>
                <p><strong>Capacity:</strong> ${event.capacity ?? "N/A"}</p>
                <p><strong>Club:</strong> ${escapeHTML(clubName)}</p>
                <p><strong>Approval:</strong> ${escapeHTML(event.approvalStatus || "pending")}</p>

                <div class="event-actions">
                    <button onclick="editEvent('${eventId}')">
                        Edit
                    </button>

                    ${
                        event.status !== "cancelled" &&
                        event.status !== "completed"
                        ? `<button class="danger-btn" onclick="cancelEvent('${eventId}')">
                                Cancel Event
                           </button>`
                        : ""
                    }
                </div>
            </div>
        `;
    }).join("");
}

// ========================================
// 8. CREATE EVENT
// ========================================

async function createEvent(eventData) {
    try {
        const clubId = findOrganizerClubId();

        if (!clubId) {
            showMessage(
                "Your club ID could not be found. Please ask your developer to connect the organizer's club endpoint.",
                "error"
            );
            return;
        }

        eventData.club = clubId;

        const data = await apiRequest("/events", "POST", eventData);

        showMessage(data.message || "Event created successfully!");

        resetEventForm();
        await loadEvents();

    } catch (error) {
        console.error("Create event error:", error);
        showMessage(error.message, "error");
    }
}

// ========================================
// 9. UPDATE EVENT
// ========================================

async function updateEvent(eventId, eventData) {
    try {
        const data = await apiRequest(
            `/events/${eventId}`,
            "PUT",
            eventData
        );

        showMessage(data.message || "Event updated successfully!");

        resetEventForm();
        await loadEvents();

    } catch (error) {
        console.error("Update event error:", error);
        showMessage(error.message, "error");
    }
}

// ========================================
// 10. EVENT FORM SUBMISSION
// ========================================

function setupEventForm() {
    const form = document.getElementById("eventForm");

    if (!form) return;

    form.addEventListener("submit", async function (e) {
        e.preventDefault();

        const eventId = document.getElementById("eventId")?.value;

        const title = document.getElementById("title").value.trim();
        const description = document.getElementById("description").value.trim();
        const date = document.getElementById("date").value;
        const venue = document.getElementById("venue").value.trim();
        const category = document.getElementById("category").value;
        const capacity = Number(document.getElementById("capacity").value);

        if (!title || !description || !date || !venue || !category) {
            showMessage("Please fill in all required fields.", "error");
            return;
        }

        if (!Number.isInteger(capacity) || capacity <= 0) {
            showMessage("Capacity must be a positive whole number.", "error");
            return;
        }

        const eventData = {
            title,
            description,
            date: new Date(date).toISOString(),
            venue,
            category,
            capacity
        };

        if (eventId) {
            await updateEvent(eventId, eventData);
        } else {
            await createEvent(eventData);
        }
    });
}

// ========================================
// 11. EDIT EVENT
// ========================================

function editEvent(eventId) {
    const event = events.find(item => item._id === eventId);

    if (!event) {
        showMessage("Event not found.", "error");
        return;
    }

    document.getElementById("eventId").value = event._id;
    document.getElementById("title").value = event.title || "";
    document.getElementById("description").value = event.description || "";
    document.getElementById("venue").value = event.venue || "";
    document.getElementById("category").value = event.category || "";
    document.getElementById("capacity").value = event.capacity || "";

    if (event.date) {
        const date = new Date(event.date);
        const localDate = new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        );

        document.getElementById("date").value =
            localDate.toISOString().slice(0, 16);
    }

    const heading = document.getElementById("eventFormTitle");
    const saveButton = document.getElementById("saveEventBtn");

    if (heading) heading.textContent = "Edit Event";
    if (saveButton) saveButton.textContent = "Update Event";

    document.getElementById("eventForm")?.scrollIntoView({
        behavior: "smooth"
    });
}

// ========================================
// 12. RESET EVENT FORM
// ========================================

function resetEventForm() {
    const form = document.getElementById("eventForm");

    if (form) form.reset();

    const eventId = document.getElementById("eventId");

    if (eventId) eventId.value = "";

    const heading = document.getElementById("eventFormTitle");
    const saveButton = document.getElementById("saveEventBtn");

    if (heading) heading.textContent = "Create New Event";
    if (saveButton) saveButton.textContent = "Create Event";
}

// ========================================
// 13. CANCEL EVENT
// ========================================

async function cancelEvent(eventId) {
    const reason = prompt("Enter the reason for cancelling this event:");

    if (reason === null) return;

    if (!reason.trim()) {
        showMessage("Cancellation reason is required.", "error");
        return;
    }

    const confirmed = confirm(
        "Are you sure you want to cancel this event?"
    );

    if (!confirmed) return;

    try {
        const data = await apiRequest(
            `/events/${eventId}/cancel`,
            "PATCH",
            { reason: reason.trim() }
        );

        showMessage(data.message || "Event cancelled successfully!");

        await loadEvents();

    } catch (error) {
        console.error("Cancel event error:", error);
        showMessage(error.message, "error");
    }
}

// ========================================
// 14. EVENT DROPDOWNS
// ========================================

function populateEventDropdowns() {
    const dropdownIds = [
        "qrEventSelect",
        "participantsEventSelect",
        "waitlistEventSelect",
        "feedbackEventSelect"
    ];

    dropdownIds.forEach(id => {
        const select = document.getElementById(id);

        if (!select) return;

        const previousValue = select.value;

        select.innerHTML = `<option value="">Select an event</option>`;

        events.forEach(event => {
            const option = document.createElement("option");

            option.value = event._id;
            option.textContent = event.title;

            select.appendChild(option);
        });

        if (events.some(event => event._id === previousValue)) {
            select.value = previousValue;
        }
    });
}

// ========================================
// 15. GENERATE ATTENDANCE QR
// ========================================

async function generateQR() {
    const select = document.getElementById("qrEventSelect");

    const eventId = select?.value;

    if (!eventId) {
        showMessage("Please select an event.", "error");
        return;
    }

    try {
        const data = await apiRequest(
            `/attendance/event/${eventId}/qr`,
            "POST"
        );

        const qrContainer = document.getElementById("qrContainer");

        if (!qrContainer) return;

        qrContainer.innerHTML = `
            <div class="qr-result">
                <h3>Attendance QR Code</h3>

                <img
                    src="${data.qrCode}"
                    alt="Attendance QR Code"
                    class="qr-image"
                >

                <p>Students can scan this QR code to mark attendance.</p>
            </div>
        `;

        qrExpiryTime = new Date(data.expiresAt).getTime();

        startQRTimer();

        showMessage(data.message || "QR code generated successfully!");

    } catch (error) {
        console.error("Generate QR error:", error);
        showMessage(error.message, "error");
    }
}

// ========================================
// 16. QR COUNTDOWN TIMER
// ========================================

function startQRTimer() {
    if (qrTimer) {
        clearInterval(qrTimer);
    }

    updateQRTimer();

    qrTimer = setInterval(updateQRTimer, 1000);
}

function updateQRTimer() {
    const countdownElement = document.getElementById("qrCountdown");

    if (!countdownElement || !qrExpiryTime) return;

    const remaining = Math.max(
        0,
        Math.floor((qrExpiryTime - Date.now()) / 1000)
    );

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    countdownElement.textContent =
        `QR expires in ${minutes}:${String(seconds).padStart(2, "0")}`;

    if (remaining <= 0) {
        clearInterval(qrTimer);
        qrTimer = null;

        countdownElement.textContent = "QR code expired. Generate a new one.";

        const qrContainer = document.getElementById("qrContainer");

        if (qrContainer) {
            qrContainer.innerHTML +=
                `<p class="error">This QR code has expired.</p>`;
        }
    }
}

// ========================================
// 17. REVOKE QR CODE
// ========================================

async function revokeQR() {
    const eventId = document.getElementById("qrEventSelect")?.value;

    if (!eventId) {
        showMessage("Please select an event.", "error");
        return;
    }

    if (!confirm("Are you sure you want to revoke this QR code?")) {
        return;
    }

    try {
        const data = await apiRequest(
            `/attendance/event/${eventId}/qr`,
            "DELETE"
        );

        if (qrTimer) {
            clearInterval(qrTimer);
            qrTimer = null;
        }

        qrExpiryTime = null;

        const qrContainer = document.getElementById("qrContainer");
        const countdown = document.getElementById("qrCountdown");

        if (qrContainer) {
            qrContainer.innerHTML = "<p>QR code revoked.</p>";
        }

        if (countdown) {
            countdown.textContent = "";
        }

        showMessage(data.message || "QR code revoked successfully!");

    } catch (error) {
        console.error("Revoke QR error:", error);
        showMessage(error.message, "error");
    }
}

// ========================================
// 18. LOAD PARTICIPANTS
// ========================================

async function loadParticipants() {
    const eventId =
        document.getElementById("participantsEventSelect")?.value;

    const container = document.getElementById("participantsList");

    if (!eventId) {
        if (container) container.innerHTML = "<p>Select an event.</p>";
        return;
    }

    if (container) container.innerHTML = "<p>Loading participants...</p>";

    try {
        const data = await apiRequest(
            `/events/${eventId}/participants`
        );

        const participants =
            data.participants ||
            data.registrations ||
            data.students ||
            [];

        if (!container) return;

        if (participants.length === 0) {
            container.innerHTML = "<p>No participants registered yet.</p>";
            return;
        }

        container.innerHTML = participants.map((item, index) => {
            const student = item.student || item.user || item;

            return `
                <div class="data-card">
                    <strong>${index + 1}. ${escapeHTML(student.name || "Student")}</strong>
                    <p>${escapeHTML(student.email || "No email available")}</p>
                </div>
            `;
        }).join("");

    } catch (error) {
        console.error("Participants error:", error);

        if (container) {
            container.innerHTML =
                `<p class="error">${escapeHTML(error.message)}</p>`;
        }
    }
}

// ========================================
// 19. LOAD EVENT WAITLIST
// ========================================

async function loadWaitlist() {
    const eventId =
        document.getElementById("waitlistEventSelect")?.value;

    const container = document.getElementById("waitlistList");

    if (!eventId) {
        if (container) container.innerHTML = "<p>Select an event.</p>";
        return;
    }

    if (container) container.innerHTML = "<p>Loading waitlist...</p>";

    try {
        const data = await apiRequest(
            `/waitlist/event/${eventId}`
        );

        const waitlist = data.waitlist || [];

        if (!container) return;

        if (waitlist.length === 0) {
            container.innerHTML = "<p>No students are currently on the waitlist.</p>";
            return;
        }

        container.innerHTML = waitlist.map(item => `
            <div class="data-card">
                <strong>Position ${item.position}: ${escapeHTML(item.student?.name || "Student")}</strong>
                <p>${escapeHTML(item.student?.email || "No email available")}</p>
                <p>Status: ${escapeHTML(item.status || "waiting")}</p>
                <small>
                    Joined: ${
                        item.joinedAt
                            ? new Date(item.joinedAt).toLocaleString()
                            : "Unknown"
                    }
                </small>
            </div>
        `).join("");

    } catch (error) {
        console.error("Waitlist error:", error);

        if (container) {
            container.innerHTML =
                `<p class="error">${escapeHTML(error.message)}</p>`;
        }
    }
}

// ========================================
// 20. LOAD ATTENDANCE
// ========================================

async function getAttendanceCount(eventId) {
    try {
        const data = await apiRequest(
            `/attendance/event/${eventId}/count`
        );

        return data.attendanceCount || 0;

    } catch (error) {
        console.error("Attendance count error:", error);
        return 0;
    }
}

// ========================================
// 21. LOAD FEEDBACK SUMMARY
// ========================================

async function loadFeedbackSummary() {
    const eventId =
        document.getElementById("feedbackEventSelect")?.value;

    const container = document.getElementById("feedbackSummary");

    if (!eventId) {
        if (container) container.innerHTML = "<p>Select an event.</p>";
        return;
    }

    if (container) container.innerHTML = "<p>Loading feedback...</p>";

    try {
        const data = await apiRequest(
            `/feedback/event/${eventId}/summary`
        );

        if (!container) return;

        const distribution = data.ratingDistribution || {};

        container.innerHTML = `
            <div class="feedback-card">
                <h3>${escapeHTML(data.event?.title || "Event Feedback")}</h3>

                <h2>${Number(data.averageRating || 0).toFixed(2)} / 5 ⭐</h2>

                <p>Total Reviews: ${data.totalFeedback || 0}</p>

                <h4>Rating Distribution</h4>

                ${[5, 4, 3, 2, 1].map(rating => `
                    <p>
                        ${rating} ⭐ :
                        ${distribution[rating] || 0} reviews
                    </p>
                `).join("")}
            </div>
        `;

    } catch (error) {
        console.error("Feedback summary error:", error);

        if (container) {
            container.innerHTML =
                `<p class="error">${escapeHTML(error.message)}</p>`;
        }
    }
}

// ========================================
// 22. UPDATE DASHBOARD STATISTICS
// ========================================

async function updateDashboardStats() {
    const totalEventsElement = document.getElementById("totalEvents");
    const totalRegistrationsElement = document.getElementById("totalRegistrations");
    const totalAttendanceElement = document.getElementById("totalAttendance");
    const averageRatingElement = document.getElementById("averageRating");

    if (totalEventsElement) {
        totalEventsElement.textContent = events.length;
    }

    let registrations = 0;
    let attendance = 0;
    let ratingTotal = 0;
    let ratedEvents = 0;

    for (const event of events) {
        try {
            const [participantData, attendanceData, feedbackData] =
                await Promise.all([
                    apiRequest(`/events/${event._id}/participants`).catch(() => ({})),
                    apiRequest(`/attendance/event/${event._id}/count`).catch(() => ({})),
                    apiRequest(`/feedback/event/${event._id}/summary`).catch(() => ({}))
                ]);

            const participantList =
                participantData.participants ||
                participantData.registrations ||
                participantData.students ||
                [];

            registrations +=
                participantData.totalRegistrations ??
                participantData.count ??
                participantList.length;

            attendance += attendanceData.attendanceCount || 0;

            if (feedbackData.totalFeedback > 0) {
                ratingTotal += Number(feedbackData.averageRating || 0);
                ratedEvents++;
            }

        } catch (error) {
            console.error("Statistics error:", error);
        }
    }

    if (totalRegistrationsElement) {
        totalRegistrationsElement.textContent = registrations;
    }

    if (totalAttendanceElement) {
        totalAttendanceElement.textContent = attendance;
    }

    if (averageRatingElement) {
        averageRatingElement.textContent =
            ratedEvents > 0
                ? (ratingTotal / ratedEvents).toFixed(2) + " ⭐"
                : "N/A";
    }
}

// ========================================
// 23. HTML ESCAPING
// ========================================

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[character];
    });
}

// ========================================
// 24. CONNECT BUTTONS AND DROPDOWNS
// ========================================

function setupDashboard() {
    document.getElementById("logoutBtn")
        ?.addEventListener("click", logout);

    document.getElementById("refreshEventsBtn")
        ?.addEventListener("click", loadEvents);

    document.getElementById("resetFormBtn")
        ?.addEventListener("click", resetEventForm);

    document.getElementById("generateQrBtn")
        ?.addEventListener("click", generateQR);

    document.getElementById("revokeQrBtn")
        ?.addEventListener("click", revokeQR);

    document.getElementById("participantsEventSelect")
        ?.addEventListener("change", loadParticipants);

    document.getElementById("waitlistEventSelect")
        ?.addEventListener("change", loadWaitlist);

    document.getElementById("feedbackEventSelect")
        ?.addEventListener("change", loadFeedbackSummary);

    setupEventForm();
}

// ========================================
// 25. INITIALIZE DASHBOARD
// ========================================

document.addEventListener("DOMContentLoaded", async function () {
    if (!checkLogin()) return;

    displayOrganizerName();
    setupDashboard();

    await loadEvents();
});

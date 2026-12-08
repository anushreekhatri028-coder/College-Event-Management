
// ============================================================
// CAMPUSCONNECT - EVENT DETAILS PAGE
// File: frontend/event-details/script.js
// ============================================================


// ============================================================
// 1. API CONFIGURATION
// ============================================================

const API_BASE_URL = "http://localhost:5000/api";

const API = {
    getEvent: (eventId) =>
        `${API_BASE_URL}/events/${encodeURIComponent(eventId)}`,

    myRegistrations:
        `${API_BASE_URL}/registrations/my`,

    registerForEvent: (eventId) =>
        `${API_BASE_URL}/registrations/event/${encodeURIComponent(eventId)}`,

    cancelRegistration: (eventId) =>
        `${API_BASE_URL}/registrations/event/${encodeURIComponent(eventId)}`,

    myWaitlist:
        `${API_BASE_URL}/waitlist/my`,

    joinWaitlist: (eventId) =>
        `${API_BASE_URL}/waitlist/event/${encodeURIComponent(eventId)}`,

    leaveWaitlist: (eventId) =>
        `${API_BASE_URL}/waitlist/event/${encodeURIComponent(eventId)}`,

    submitFeedback: (eventId) =>
        `${API_BASE_URL}/feedback/event/${encodeURIComponent(eventId)}`,

    getFeedback: (eventId) =>
        `${API_BASE_URL}/feedback/event/${encodeURIComponent(eventId)}`,

    getFeedbackSummary: (eventId) =>
        `${API_BASE_URL}/feedback/event/${encodeURIComponent(eventId)}/summary`
};


// ============================================================
// 2. PAGE STATE
// ============================================================

let currentEvent = null;
let currentEventId = null;

let myRegistrations = [];
let myWaitlist = [];

let isRegistered = false;
let isOnWaitlist = false;

let registrationActionInProgress = false;
let waitlistActionInProgress = false;
let feedbackActionInProgress = false;


// ============================================================
// 3. AUTHENTICATION HELPERS
// ============================================================

function getToken() {
    return (
        localStorage.getItem("token") ||
        localStorage.getItem("authToken") ||
        sessionStorage.getItem("token") ||
        sessionStorage.getItem("authToken") ||
        ""
    );
}


function getStoredUser() {
    const possibleKeys = [
        "user",
        "student",
        "currentUser",
        "loggedInUser"
    ];

    for (const key of possibleKeys) {
        const storedValue =
            localStorage.getItem(key) ||
            sessionStorage.getItem(key);

        if (!storedValue) continue;

        try {
            const parsed = JSON.parse(storedValue);

            if (parsed && typeof parsed === "object") {
                return parsed.user || parsed;
            }
        } catch (error) {
            console.warn("Unable to read stored user.");
        }
    }

    return null;
}


function clearLoginData() {
    const keys = [
        "token",
        "authToken",
        "user",
        "student",
        "currentUser",
        "loggedInUser"
    ];

    keys.forEach((key) => {
        localStorage.removeItem(key);
        sessionStorage.removeItem(key);
    });
}


function redirectToLogin() {
    window.location.href = "../login/index.html";
}


// ============================================================
// 4. API REQUEST HELPER
// ============================================================

async function apiRequest(url, options = {}) {
    const token = getToken();

    const headers = {
        Accept: "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    if (
        options.body &&
        typeof options.body === "string" &&
        !headers["Content-Type"]
    ) {
        headers["Content-Type"] = "application/json";
    }

    let response;

    try {
        response = await fetch(url, {
            ...options,
            headers
        });
    } catch (error) {
        throw new Error(
            "Unable to connect to the backend. Make sure your server is running on port 5000."
        );
    }

    const responseText = await response.text();

    let data = null;

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch (error) {
            data = {
                message: responseText
            };
        }
    }

    if (response.status === 401) {
        clearLoginData();

        throw new Error(
            "Your session has expired. Please log in again."
        );
    }

    if (response.status === 403) {
        throw new Error(
            data?.message ||
            "You are not authorized to perform this action."
        );
    }

    if (!response.ok) {
        throw new Error(
            data?.message ||
            data?.error ||
            `Request failed with status ${response.status}.`
        );
    }

    return data;
}


// ============================================================
// 5. GENERAL HELPERS
// ============================================================

function getElement(id) {
    return document.getElementById(id);
}


function setText(id, value) {
    const element = getElement(id);

    if (element) {
        element.textContent =
            value === undefined || value === null || value === ""
                ? "Not available"
                : String(value);
    }
}


function showMessage(id, message, type = "info") {
    const element = getElement(id);

    if (!element) return;

    element.textContent = message;
    element.className = `message ${type}`;
}


function hideElement(id) {
    const element = getElement(id);

    if (element) {
        element.hidden = true;
    }
}


function showElement(id) {
    const element = getElement(id);

    if (element) {
        element.hidden = false;
    }
}


function getErrorMessage(error) {
    return error?.message || "Something went wrong. Please try again.";
}


function extractList(data, possibleKeys = []) {
    if (Array.isArray(data)) {
        return data;
    }

    if (!data || typeof data !== "object") {
        return [];
    }

    const keys = [
        ...possibleKeys,
        "data",
        "results",
        "items",
        "events",
        "registrations",
        "waitlist",
        "entries",
        "feedback",
        "reviews"
    ];

    for (const key of keys) {
        const value = data[key];

        if (Array.isArray(value)) {
            return value;
        }

        if (value && typeof value === "object") {
            const nested = extractList(value);

            if (nested.length > 0) {
                return nested;
            }
        }
    }

    return [];
}


function formatDate(value) {
    if (!value) {
        return "Not announced";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "Not available";
    }

    return date.toLocaleString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit"
    });
}


function getId(item) {
    if (!item || typeof item !== "object") {
        return "";
    }

    return String(item._id || item.id || "");
}


function getEventFromRecord(record) {
    if (!record || typeof record !== "object") {
        return {};
    }

    return (
        record.event ||
        record.eventId ||
        record.eventDetails ||
        {}
    );
}


function getRecordEventId(record) {
    if (!record || typeof record !== "object") {
        return "";
    }

    const event = getEventFromRecord(record);

    const id =
        record.eventId?._id ||
        record.eventId?.id ||
        event?._id ||
        event?.id ||
        (typeof record.eventId === "string"
            ? record.eventId
            : "") ||
        record.event?._id ||
        record.event?.id ||
        "";

    return String(id);
}


function getEventTitle(event) {
    return (
        event?.title ||
        event?.name ||
        event?.eventName ||
        "Untitled Event"
    );
}


function getEventStatus(event) {
    return String(
        event?.status || "scheduled"
    ).toLowerCase();
}


function getApprovalStatus(event) {
    return String(
        event?.approvalStatus || "not specified"
    ).toLowerCase();
}


function getClubName(event) {
    const club = event?.club;

    if (typeof club === "string") {
        return club;
    }

    return (
        club?.name ||
        club?.clubName ||
        event?.clubName ||
        "Not available"
    );
}


function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
        element.className = className;
    }

    if (text !== undefined && text !== null) {
        element.textContent = String(text);
    }

    return element;
}


// ============================================================
// 6. GET EVENT ID FROM URL
// ============================================================

function getEventIdFromURL() {
    const params = new URLSearchParams(window.location.search);

    return (
        params.get("id") ||
        params.get("eventId") ||
        ""
    );
}


// ============================================================
// 7. LOAD EVENT DETAILS
// ============================================================

async function loadEventDetails() {
    if (!currentEventId) {
        showErrorSection(
            "Event ID is missing from the URL."
        );

        return;
    }

    try {
        const response = await apiRequest(
            API.getEvent(currentEventId)
        );

        const event =
            response?.event ||
            response?.data?.event ||
            response?.data ||
            response;

        if (!event || typeof event !== "object" || !getId(event)) {
            throw new Error("Event not found.");
        }

        currentEvent = event;

        renderEventDetails(currentEvent);

        hideElement("loading-section");
        showElement("event-details-section");

        await Promise.allSettled([
            loadRegistrationStatus(),
            loadWaitlistStatus(),
            loadFeedback(),
            loadFeedbackSummary()
        ]);

    } catch (error) {
        showErrorSection(getErrorMessage(error));
    }
}


// ============================================================
// 8. RENDER EVENT DETAILS
// ============================================================

function renderEventDetails(event) {
    setText(
        "event-title",
        getEventTitle(event)
    );

    setText(
        "event-description",
        event.description ||
        event.details ||
        "No description available."
    );

    setText(
        "event-category",
        event.category || "Other"
    );

    setText(
        "event-date",
        formatDate(event.date)
    );

    setText(
        "event-venue",
        event.venue || event.location
    );

    setText(
        "event-club",
        getClubName(event)
    );

    setText(
        "event-capacity",
        event.capacity !== undefined
            ? event.capacity
            : "Not specified"
    );

    setText(
        "event-approval",
        event.approvalStatus || "Not specified"
    );

    setText(
        "event-status-detail",
        event.status || "Scheduled"
    );

    setText(
        "event-status",
        event.status || "Scheduled"
    );

    setText(
        "event-category",
        event.category || "Other"
    );
}


// ============================================================
// 9. ERROR SECTION
// ============================================================

function showErrorSection(message) {
    hideElement("loading-section");
    hideElement("event-details-section");

    showElement("error-section");

    setText("error-message", message);
}


// ============================================================
// 10. CHECK STUDENT REGISTRATION STATUS
// ============================================================

async function loadRegistrationStatus() {
    try {
        const response = await apiRequest(
            API.myRegistrations
        );

        myRegistrations = extractList(
            response,
            ["registrations"]
        );

        isRegistered = myRegistrations.some((record) => {
            return (
                getRecordEventId(record) ===
                String(currentEventId)
            );
        });

        renderRegistrationStatus();

    } catch (error) {
        console.error(
            "Unable to check registration status:",
            error
        );

        setText(
            "registration-status",
            "Unable to check registration status."
        );

        hideElement("register-button");
        hideElement("cancel-registration-button");
    }
}


// ============================================================
// 11. CHECK WHETHER EVENT IS FULL
// ============================================================

function isEventFull(event) {
    if (!event) return false;

    if (event.isFull === true || event.full === true) {
        return true;
    }

    const capacity = Number(event.capacity);

    const registeredCount = Number(
        event.registrationCount ??
        event.registeredCount ??
        event.totalRegistrations ??
        event.currentRegistrations
    );

    if (
        Number.isFinite(capacity) &&
        capacity > 0 &&
        Number.isFinite(registeredCount)
    ) {
        return registeredCount >= capacity;
    }

    return false;
}


// ============================================================
// 12. CHECK WHETHER REGISTRATION IS OPEN
// ============================================================

function canRegisterForEvent() {
    if (!currentEvent) return false;

    const approvalStatus = getApprovalStatus(currentEvent);
    const eventStatus = getEventStatus(currentEvent);

    const eventDate = new Date(currentEvent.date);

    const validDate =
        currentEvent.date &&
        !Number.isNaN(eventDate.getTime());

    const isFutureEvent =
        validDate && eventDate > new Date();

    return (
        approvalStatus === "approved" &&
        eventStatus === "scheduled" &&
        isFutureEvent
    );
}


// ============================================================
// 13. RENDER REGISTRATION STATUS
// ============================================================

function renderRegistrationStatus() {
    const registerButton = getElement("register-button");
    const cancelButton = getElement("cancel-registration-button");
    const waitlistButton = getElement("waitlist-button");

    if (registerButton) {
        registerButton.hidden = true;
    }

    if (cancelButton) {
        cancelButton.hidden = true;
    }

    if (waitlistButton) {
        waitlistButton.hidden = true;
    }

    if (isRegistered) {
        setText(
            "registration-status",
            "You are already registered for this event."
        );

        if (canCancelRegistration()) {
            showElement("cancel-registration-button");
        }

        return;
    }

    if (!canRegisterForEvent()) {
        setText(
            "registration-status",
            "Registration is not currently available for this event."
        );

        return;
    }

    if (isEventFull(currentEvent)) {
        setText(
            "registration-status",
            "This event appears to be full. You can check the waitlist option."
        );

        if (!isOnWaitlist) {
            showElement("waitlist-button");
            setText("waitlist-button", "Join Waitlist");
        } else {
            showElement("waitlist-button");
            setText("waitlist-button", "Leave Waitlist");
        }

        return;
    }

    setText(
        "registration-status",
        "You have not registered for this event yet."
    );

    showElement("register-button");
}


function canCancelRegistration() {
    if (!currentEvent) return false;

    const eventStatus = getEventStatus(currentEvent);
    const eventDate = new Date(currentEvent.date);

    if (Number.isNaN(eventDate.getTime())) {
        return false;
    }

    return (
        eventStatus === "scheduled" &&
        eventDate > new Date()
    );
}


// ============================================================
// 14. REGISTER FOR EVENT
// ============================================================

async function registerForEvent() {
    if (!getToken()) {
        alert("Please log in before registering.");
        redirectToLogin();
        return;
    }

    if (registrationActionInProgress) return;

    if (!canRegisterForEvent()) {
        showMessage(
            "page-message",
            "Registration is not available for this event.",
            "error"
        );

        return;
    }

    if (isEventFull(currentEvent)) {
        showMessage(
            "page-message",
            "This event appears to be full. Please use the waitlist option.",
            "error"
        );

        return;
    }

    const confirmed = window.confirm(
        `Do you want to register for "${getEventTitle(currentEvent)}"?`
    );

    if (!confirmed) return;

    registrationActionInProgress = true;

    const button = getElement("register-button");

    if (button) {
        button.disabled = true;
        button.textContent = "Registering...";
    }

    try {
        const response = await apiRequest(
            API.registerForEvent(currentEventId),
            {
                method: "POST"
            }
        );

        showMessage(
            "page-message",
            response?.message ||
            "You have successfully registered for this event.",
            "success"
        );

        await loadRegistrationStatus();

    } catch (error) {
        showMessage(
            "page-message",
            getErrorMessage(error),
            "error"
        );

    } finally {
        registrationActionInProgress = false;

        if (button) {
            button.disabled = false;
            button.textContent = "Register for Event";
        }
    }
}


// ============================================================
// 15. CANCEL EVENT REGISTRATION
// ============================================================

async function cancelEventRegistration() {
    if (!getToken()) {
        redirectToLogin();
        return;
    }

    if (registrationActionInProgress) return;

    const confirmed = window.confirm(
        "Are you sure you want to cancel your registration?"
    );

    if (!confirmed) return;

    registrationActionInProgress = true;

    const button = getElement("cancel-registration-button");

    if (button) {
        button.disabled = true;
        button.textContent = "Cancelling...";
    }

    try {
        const response = await apiRequest(
            API.cancelRegistration(currentEventId),
            {
                method: "DELETE"
            }
        );

        showMessage(
            "page-message",
            response?.message ||
            "Your registration has been cancelled.",
            "success"
        );

        isRegistered = false;

        await loadRegistrationStatus();

    } catch (error) {
        showMessage(
            "page-message",
            getErrorMessage(error),
            "error"
        );

    } finally {
        registrationActionInProgress = false;

        if (button) {
            button.disabled = false;
            button.textContent = "Cancel Registration";
        }
    }
}


// ============================================================
// 16. CHECK WAITLIST STATUS
// ============================================================

async function loadWaitlistStatus() {
    try {
        const response = await apiRequest(
            API.myWaitlist
        );

        myWaitlist = extractList(
            response,
            ["waitlist", "entries"]
        );

        isOnWaitlist = myWaitlist.some((record) => {
            return (
                getRecordEventId(record) ===
                String(currentEventId)
            );
        });

        renderRegistrationStatus();

    } catch (error) {
        console.error(
            "Unable to check waitlist status:",
            error
        );

        // Keep the rest of the event details page working.
    }
}


// ============================================================
// 17. JOIN WAITLIST
// ============================================================

async function joinWaitlist() {
    if (!getToken()) {
        alert("Please log in to join the waitlist.");
        redirectToLogin();
        return;
    }

    if (waitlistActionInProgress) return;

    const confirmed = window.confirm(
        "Do you want to join the waitlist for this event?"
    );

    if (!confirmed) return;

    waitlistActionInProgress = true;

    const button = getElement("waitlist-button");

    if (button) {
        button.disabled = true;
        button.textContent = "Joining...";
    }

    try {
        const response = await apiRequest(
            API.joinWaitlist(currentEventId),
            {
                method: "POST"
            }
        );

        showMessage(
            "page-message",
            response?.message ||
            "You have joined the event waitlist.",
            "success"
        );

        await loadWaitlistStatus();

    } catch (error) {
        showMessage(
            "page-message",
            getErrorMessage(error),
            "error"
        );

    } finally {
        waitlistActionInProgress = false;

        if (button) {
            button.disabled = false;
        }
    }
}


// ============================================================
// 18. LEAVE WAITLIST
// ============================================================

async function leaveWaitlist() {
    if (!getToken()) {
        redirectToLogin();
        return;
    }

    if (waitlistActionInProgress) return;

    const confirmed = window.confirm(
        "Are you sure you want to leave the waitlist?"
    );

    if (!confirmed) return;

    waitlistActionInProgress = true;

    const button = getElement("waitlist-button");

    if (button) {
        button.disabled = true;
        button.textContent = "Leaving...";
    }

    try {
        const response = await apiRequest(
            API.leaveWaitlist(currentEventId),
            {
                method: "DELETE"
            }
        );

        showMessage(
            "page-message",
            response?.message ||
            "You have left the waitlist.",
            "success"
        );

        await loadWaitlistStatus();

    } catch (error) {
        showMessage(
            "page-message",
            getErrorMessage(error),
            "error"
        );

    } finally {
        waitlistActionInProgress = false;

        if (button) {
            button.disabled = false;
        }
    }
}


// ============================================================
// 19. WAITLIST BUTTON HANDLER
// ============================================================

async function handleWaitlistButton() {
    if (isOnWaitlist) {
        await leaveWaitlist();
    } else {
        await joinWaitlist();
    }
}


// ============================================================
// 20. LOAD EVENT FEEDBACK
// ============================================================

async function loadFeedback() {
    const container = getElement("feedback-list");

    if (!container) return;

    container.replaceChildren();

    try {
        const response = await apiRequest(
            API.getFeedback(currentEventId)
        );

        const feedbackList = extractList(
            response,
            ["feedback", "reviews"]
        );

        renderFeedback(feedbackList);

    } catch (error) {
        console.error(
            "Unable to load feedback:",
            error
        );

        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "Unable to load event reviews."
            )
        );
    }
}


// ============================================================
// 21. RENDER EVENT FEEDBACK
// ============================================================

function renderFeedback(feedbackList) {
    const container = getElement("feedback-list");

    if (!container) return;

    container.replaceChildren();

    if (!feedbackList.length) {
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "No reviews have been submitted for this event yet."
            )
        );

        return;
    }

    feedbackList.forEach((feedback) => {
        const card = createElement(
            "article",
            "feedback-card"
        );

        const student =
            feedback.student ||
            feedback.user ||
            {};

        const studentName =
            student.name ||
            student.fullName ||
            feedback.studentName ||
            "Student";

        const rating = Number(feedback.rating);

        const validRating =
            Number.isFinite(rating) &&
            rating >= 1 &&
            rating <= 5;

        const ratingText = validRating
            ? `${"★".repeat(rating)}${"☆".repeat(5 - rating)}`
            : "Rating not available";

        const comment =
            feedback.comment ||
            feedback.review ||
            "No comment provided.";

        const date =
            feedback.createdAt ||
            feedback.updatedAt;

        card.appendChild(
            createElement(
                "h3",
                "feedback-student",
                studentName
            )
        );

        card.appendChild(
            createElement(
                "p",
                "feedback-rating",
                ratingText
            )
        );

        card.appendChild(
            createElement(
                "p",
                "feedback-comment",
                comment
            )
        );

        if (date) {
            card.appendChild(
                createElement(
                    "p",
                    "feedback-date",
                    formatDate(date)
                )
            );
        }

        container.appendChild(card);
    });
}


// ============================================================
// 22. LOAD FEEDBACK SUMMARY
// ============================================================

async function loadFeedbackSummary() {
    const container = getElement("feedback-summary");

    if (!container) return;

    container.replaceChildren();

    try {
        const response = await apiRequest(
            API.getFeedbackSummary(currentEventId)
        );

        const summary =
            response?.summary ||
            response?.data?.summary ||
            response?.data ||
            response;

        renderFeedbackSummary(summary);

    } catch (error) {
        console.error(
            "Unable to load feedback summary:",
            error
        );

        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "Feedback summary is not available."
            )
        );
    }
}


// ============================================================
// 23. RENDER FEEDBACK SUMMARY
// ============================================================

function renderFeedbackSummary(summary) {
    const container = getElement("feedback-summary");

    if (!container) return;

    container.replaceChildren();

    if (!summary || typeof summary !== "object") {
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "No feedback summary available."
            )
        );

        return;
    }

    const averageRating =
        summary.averageRating ??
        summary.average ??
        summary.avgRating;

    const totalReviews =
        summary.totalFeedback ??
        summary.totalReviews ??
        summary.total ??
        summary.count;

    if (
        averageRating === undefined &&
        totalReviews === undefined
    ) {
        container.appendChild(
            createElement(
                "p",
                "empty-state",
                "No feedback summary available yet."
            )
        );

        return;
    }

    if (averageRating !== undefined) {
        const ratingNumber = Number(averageRating);

        container.appendChild(
            createElement(
                "h3",
                "average-rating",
                Number.isFinite(ratingNumber)
                    ? `${ratingNumber.toFixed(1)} / 5`
                    : String(averageRating)
            )
        );
    }

    if (totalReviews !== undefined) {
        container.appendChild(
            createElement(
                "p",
                "total-reviews",
                `Total reviews: ${totalReviews}`
            )
        );
    }
}


// ============================================================
// 24. SUBMIT FEEDBACK
// ============================================================

async function submitFeedback(event) {
    event.preventDefault();

    if (!getToken()) {
        alert("Please log in before submitting feedback.");
        redirectToLogin();
        return;
    }

    if (feedbackActionInProgress) return;

    const ratingInput = getElement("feedback-rating");
    const commentInput = getElement("feedback-comment");

    const rating = Number(ratingInput?.value);
    const comment = commentInput?.value.trim();

    if (!rating || rating < 1 || rating > 5) {
        showMessage(
            "feedback-message",
            "Please select a rating between 1 and 5.",
            "error"
        );

        return;
    }

    if (!comment) {
        showMessage(
            "feedback-message",
            "Please enter your feedback comment.",
            "error"
        );

        return;
    }

    feedbackActionInProgress = true;

    const button = getElement("submit-feedback-button");

    if (button) {
        button.disabled = true;
        button.textContent = "Submitting...";
    }

    try {
        const response = await apiRequest(
            API.submitFeedback(currentEventId),
            {
                method: "POST",
                body: JSON.stringify({
                    rating,
                    comment
                })
            }
        );

        showMessage(
            "feedback-message",
            response?.message ||
            "Your feedback has been submitted successfully.",
            "success"
        );

        getElement("feedback-form")?.reset();

        await Promise.allSettled([
            loadFeedback(),
            loadFeedbackSummary()
        ]);

    } catch (error) {
        showMessage(
            "feedback-message",
            getErrorMessage(error),
            "error"
        );

    } finally {
        feedbackActionInProgress = false;

        if (button) {
            button.disabled = false;
            button.textContent = "Submit Feedback";
        }
    }
}


// ============================================================
// 25. BACK BUTTON
// ============================================================

function goBack() {
    if (window.history.length > 1) {
        window.history.back();
    } else {
        window.location.href =
            "../student-dashboard/index.html";
    }
}


// ============================================================
// 26. INITIALIZE EVENT DETAILS PAGE
// ============================================================

function initializeEventDetailsPage() {
    currentEventId = getEventIdFromURL();

    const backButton = getElement("back-button");

    if (backButton) {
        backButton.addEventListener(
            "click",
            goBack
        );
    }

    const registerButton = getElement("register-button");

    if (registerButton) {
        registerButton.addEventListener(
            "click",
            registerForEvent
        );
    }

    const cancelButton = getElement(
        "cancel-registration-button"
    );

    if (cancelButton) {
        cancelButton.addEventListener(
            "click",
            cancelEventRegistration
        );
    }

    const waitlistButton = getElement("waitlist-button");

    if (waitlistButton) {
        waitlistButton.addEventListener(
            "click",
            handleWaitlistButton
        );
    }

    const feedbackForm = getElement("feedback-form");

    if (feedbackForm) {
        feedbackForm.addEventListener(
            "submit",
            submitFeedback
        );
    }

    if (!getToken()) {
        showErrorSection(
            "Please log in to view event details."
        );

        setTimeout(redirectToLogin, 1500);

        return;
    }

    if (!currentEventId) {
        showErrorSection(
            "No event ID was provided. Please return to the dashboard and select an event."
        );

        return;
    }

    loadEventDetails();
}


// ============================================================
// 27. DOM CONTENT LOADED
// ============================================================

document.addEventListener(
    "DOMContentLoaded",
    initializeEventDetailsPage
);

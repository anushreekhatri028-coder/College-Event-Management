const express = require("express");

const {
    submitFeedback,
    getEventFeedback,
    getMyFeedback,
    getEventFeedbackSummary
} = require("../controllers/feedback.controller");

const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const validateObjectId = require("../middleware/validateObjectId.middleware");

const router = express.Router();

// Student submits feedback
router.post(
    "/event/:eventId",
    protect,
    authorize("student"),
    validateObjectId("eventId"),
    submitFeedback
);

// Student views own feedback
router.get(
    "/my",
    protect,
    authorize("student"),
    getMyFeedback
);

// Admin/organizer views event feedback
router.get(
    "/event/:eventId",
    protect,
    authorize(
        "organizer",
        "faculty",
        "dean",
        "superadmin"
    ),
    validateObjectId("eventId"),
    getEventFeedback
);

router.get(
    "/event/:eventId/summary",
    protect,
    authorize("organizer", "faculty", "dean", "superadmin"),
    validateObjectId("eventId"),
    getEventFeedbackSummary
);

module.exports = router;

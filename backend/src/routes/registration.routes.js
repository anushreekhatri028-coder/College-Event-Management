const express = require("express");

const {
    registerForEvent,
    getParticipants,
    cancelRegistration,
    getMyRegistrations,
    getDashboardData
} = require("../controllers/registration.controller");

const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const validateObjectId = require("../middleware/validateObjectId.middleware");

const router = express.Router();

router.post(
    "/events/:eventId/register",
    protect,
    authorize("student", "organizer"),
    validateObjectId("eventId"),
    registerForEvent
);

router.get(
    "/events/:eventId/participants",
    protect,
    authorize(
        "organizer",
        "faculty",
        "dean",
        "superadmin"
    ),
    validateObjectId("eventId"),
    getParticipants
);

router.delete(
    "/events/:eventId/register",
    protect,
    authorize("student", "organizer"),
    validateObjectId("eventId"),
    cancelRegistration
);

router.get(
    "/registrations/my",
    protect,
    authorize("student", "organizer"),
    getMyRegistrations
);

router.get(
    "/dashboard",
    protect,
    authorize("student"),
    getDashboardData
);

router.delete(
    "/event/:eventId",
    protect,
    authorize("student"),
    validateObjectId("eventId"),
    cancelRegistration
);

module.exports = router;

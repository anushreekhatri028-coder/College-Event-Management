const express = require("express");

const {
    getEventAnalytics
} = require("../controllers/analytics.controller");

const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const validateObjectId = require("../middleware/validateObjectId.middleware");

const router = express.Router();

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
    getEventAnalytics
);

module.exports = router;

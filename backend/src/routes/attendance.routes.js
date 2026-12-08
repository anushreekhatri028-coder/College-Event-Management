const express = require("express");

const {
    checkIn,
    getEventAttendance,
    getAttendanceCount,
    getMyAttendance,
    generateEventQR,
    revokeEventQR
} = require("../controllers/attendance.controller");

const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const validateObjectId = require("../middleware/validateObjectId.middleware");

const router = express.Router();

router.post(
    "/event/:eventId/qr",
    protect,
    authorize("organizer", "faculty", "dean", "superadmin"),
    validateObjectId("eventId"),
    generateEventQR
);


// Student checks in
router.post(
    "/event/:eventId/check-in",
    protect,
    authorize("student"),
    validateObjectId("eventId"),
    checkIn
);


// Student sees their attendance
router.get(
    "/my",
    protect,
    authorize("student"),
    getMyAttendance
);


// Faculty/Organizer sees event attendance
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
    getEventAttendance
);


// Attendance statistics
router.get(
    "/event/:eventId/count",
    protect,
    authorize(
        "organizer",
        "faculty",
        "dean",
        "superadmin"
    ),
    validateObjectId("eventId"),
    getAttendanceCount
);

router.delete(
    "/event/:eventId/qr",
    protect,
    authorize("organizer", "faculty", "dean", "superadmin"),
    validateObjectId("eventId"),
    revokeEventQR
);


module.exports = router;

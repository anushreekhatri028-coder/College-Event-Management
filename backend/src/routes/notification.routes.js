const express = require("express");

const {
    getMyNotifications,
    getUnreadCount,
    markNotificationAsRead
} = require("../controllers/notification.controller");

const protect = require("../middleware/auth.middleware");
const validateObjectId = require("../middleware/validateObjectId.middleware");

const router = express.Router();


// Get my notifications
router.get(
    "/",
    protect,
    getMyNotifications
);


// Get unread notification count
router.get(
    "/unread-count",
    protect,
    getUnreadCount
);


// Mark notification as read
router.patch(
    "/:id/read",
    protect,
    validateObjectId("id"),
    markNotificationAsRead
);


module.exports = router;

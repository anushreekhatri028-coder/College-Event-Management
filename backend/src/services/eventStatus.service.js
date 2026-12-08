const cron = require("node-cron");
const Event = require("../models/event.model");

const markCompletedEvents = async () => {
  const now = new Date();

  const result = await Event.updateMany(
    {
      date: { $lt: now },
      status: "scheduled",
      approvalStatus: "approved",
    },
    {
      $set: { status: "completed" },
    }
  );

  return result.modifiedCount;
};

const startEventStatusJob = () => {
  // Run immediately on startup to catch up on any past events
  markCompletedEvents()
    .then((count) => {
      if (count > 0) {
        console.log(
          `Startup event status check updated ${count} past events to completed.`
        );
      }
    })
    .catch((error) => {
      console.error("Startup event status check failed:", error.message);
    });

  // Run every 15 minutes so completed events become eligible for feedback & certificates promptly
  cron.schedule("*/15 * * * *", async () => {
    try {
      const modifiedCount = await markCompletedEvents();

      if (modifiedCount > 0) {
        console.log(
          `Event status job completed. Updated ${modifiedCount} events.`
        );
      }
    } catch (error) {
      console.error("Event status job failed:", error.message);
    }
  });

  console.log("Event status job scheduled.");
};

module.exports = { startEventStatusJob, markCompletedEvents };

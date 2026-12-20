'use strict';

const DEFAULT_RECURRING_INTERVAL_MINUTES = 23 * 60;

function shouldAutoScheduleAgent(job) {
  return Boolean(job && job.scheduleMode !== 'on_demand');
}

function getAgentScheduleIntervalMinutes(job) {
  if (!shouldAutoScheduleAgent(job)) return null;
  const configured = Number(job.intervalMinutes);
  return Number.isFinite(configured) && configured > 0
    ? Math.floor(configured)
    : DEFAULT_RECURRING_INTERVAL_MINUTES;
}

module.exports = {
  DEFAULT_RECURRING_INTERVAL_MINUTES,
  shouldAutoScheduleAgent,
  getAgentScheduleIntervalMinutes
};

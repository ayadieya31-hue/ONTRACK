const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const PRIORITY_WEIGHT = { low: 0.7, normal: 1, high: 1.35, urgent: 1.7 };

export function defaultStudyAvailability() {
  return [0, 1, 2, 3, 4, 5, 6].map(dayOfWeek => ({
    dayOfWeek,
    start: dayOfWeek === 0 || dayOfWeek === 6 ? '10:00' : '17:00',
    end: dayOfWeek === 0 || dayOfWeek === 6 ? '13:00' : '21:00',
    enabled: dayOfWeek !== 0
  }));
}

export function validAvailability(value) {
  if (!Array.isArray(value) || value.length !== 7) return false;
  const seen = new Set();
  return value.every(day => {
    if (
      !day ||
      !Number.isInteger(Number(day.dayOfWeek)) ||
      Number(day.dayOfWeek) < 0 ||
      Number(day.dayOfWeek) > 6 ||
      seen.has(Number(day.dayOfWeek))
    )
      return false;
    seen.add(Number(day.dayOfWeek));
    if (typeof day.enabled !== 'boolean') return false;
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (!timePattern.test(String(day.start)) || !timePattern.test(String(day.end))) return false;
    return !day.enabled || toMinutes(day.end) > toMinutes(day.start);
  });
}

function toMinutes(time) {
  const [hours, minutes] = String(time).split(':').map(Number);
  return hours * 60 + minutes;
}
function toLocalDateKey(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
function localDay(dateKey) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}
function fromZonedTime(dateKey, time, timeZone) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hours, minutes] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hours, minutes);
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });
  const parts = Object.fromEntries(formatter.formatToParts(new Date(target)).map(part => [part.type, part.value]));
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute)
  );
  return new Date(target - (asUtc - target));
}
function dateRange(start, end) {
  const result = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  for (; cursor <= last; cursor.setDate(cursor.getDate() + 1)) result.push(new Date(cursor));
  return result;
}

export function predictWorkload(tasks, availability, { now = new Date(), days = 14 } = {}) {
  const windowEnd = new Date(now.getTime() + days * DAY);
  const futureTasks = tasks.filter(
    task => task.itemType === 'task' && task.status !== 'completed' && new Date(task.startDate) <= windowEnd
  );
  const capacityByDay = new Map();
  const demandByDay = new Map();
  for (let offset = 0; offset < days; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    const key = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    const schedule = availability.find(item => item.dayOfWeek === day.getDay());
    capacityByDay.set(
      key,
      schedule?.enabled ? Math.max(0, (toMinutes(schedule.end) - toMinutes(schedule.start)) / 60) : 0
    );
    demandByDay.set(key, 0);
  }
  for (const task of futureTasks) {
    const due = new Date(task.startDate);
    const overdue = due < new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const span = (overdue ? [new Date(now.getFullYear(), now.getMonth(), now.getDate())] : dateRange(now, due))
      .map(
        day =>
          `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
      )
      .filter(key => demandByDay.has(key));
    if (!span.length) continue;
    const urgency = PRIORITY_WEIGHT[task.priority] || 1;
    const weightedMinutes =
      Number(task.estimatedMinutes || 60) * urgency * (1 + (Number(task.difficulty || 3) - 3) * 0.08);
    const eachDay = weightedMinutes / span.length / 60;
    span.forEach(key => demandByDay.set(key, demandByDay.get(key) + eachDay));
  }
  const forecast = [...demandByDay].map(([date, demandHours]) => {
    const availableHours = capacityByDay.get(date) || 0;
    return {
      date,
      demandHours: Number(demandHours.toFixed(1)),
      availableHours: Number(availableHours.toFixed(1)),
      pressure: availableHours ? Number((demandHours / availableHours).toFixed(2)) : demandHours ? null : 0,
      overloaded: demandHours > availableHours && demandHours > 0
    };
  });
  const totalHours = tasks
    .filter(task => task.itemType === 'task' && task.status !== 'completed')
    .reduce((total, task) => total + (Number(task.estimatedMinutes) || 60) / 60, 0);
  const overloadDays = forecast.filter(day => day.overloaded);
  const overdue = tasks.filter(
    task =>
      task.itemType === 'task' &&
      task.status !== 'completed' &&
      new Date(task.startDate) < new Date(now.getFullYear(), now.getMonth(), now.getDate())
  );
  return {
    pendingTasks: tasks.filter(task => task.itemType === 'task' && task.status !== 'completed').length,
    pendingWorkloadHours: Number(totalHours.toFixed(1)),
    dueSoon: futureTasks.filter(
      task =>
        new Date(task.startDate).getTime() >= now.getTime() &&
        new Date(task.startDate).getTime() - now.getTime() <= 7 * DAY
    ).length,
    overdueTasks: overdue.length,
    overloadedDays: overloadDays.length,
    status: overdue.length || overloadDays.length ? 'high' : totalHours > 0 ? 'balanced' : 'clear',
    forecast
  };
}

export function buildAdaptiveSessions(
  tasks,
  availability,
  existingEvents,
  { now = new Date(), timeZone = 'UTC', horizonDays = 30 } = {}
) {
  const pending = tasks.filter(
    task =>
      task.itemType === 'task' &&
      task.status !== 'completed' &&
      new Date(task.startDate) <= new Date(now.getTime() + horizonDays * DAY)
  );
  const workload = pending
    .map(task => ({
      task,
      remaining: Math.max(5, Number(task.estimatedMinutes) || 60),
      dueAt: new Date(Math.max(new Date(task.startDate).getTime(), now.getTime() + DAY))
    }))
    .sort(
      (a, b) =>
        a.dueAt - b.dueAt ||
        (PRIORITY_WEIGHT[b.task.priority] || 1) - (PRIORITY_WEIGHT[a.task.priority] || 1) ||
        Number(b.task.difficulty || 3) - Number(a.task.difficulty || 3)
    );
  const sessions = [];
  const occupied = existingEvents
    .filter(event => !event.autoGenerated && event.status !== 'completed')
    .map(event => [new Date(event.startDate), new Date(event.endDate)]);
  let pointer = 0;
  for (let offset = 0; offset < horizonDays && workload.some(item => item.remaining > 0); offset += 1) {
    const day = new Date(now.getTime() + offset * DAY);
    const dateKey = toLocalDateKey(day, timeZone);
    const local = localDay(dateKey);
    const schedule = availability.find(item => item.dayOfWeek === local.getDay());
    if (!schedule?.enabled) continue;
    const workStart = fromZonedTime(dateKey, schedule.start, timeZone);
    const workEnd = fromZonedTime(dateKey, schedule.end, timeZone);
    let slotStart = new Date(workStart);
    if (offset === 0 && now > slotStart) slotStart = new Date(Math.ceil(now.getTime() / (15 * MINUTE)) * 15 * MINUTE);
    const busyToday = occupied.filter(([start, end]) => end > workStart && start < workEnd).sort((a, b) => a[0] - b[0]);
    const gaps = [];
    let cursor = slotStart;
    for (const [busyStart, busyEnd] of busyToday) {
      if (busyEnd <= cursor || busyStart >= workEnd) continue;
      if (busyStart > cursor) gaps.push([new Date(cursor), new Date(busyStart)]);
      cursor = new Date(Math.max(cursor.getTime(), busyEnd.getTime()));
    }
    if (cursor < workEnd) gaps.push([new Date(cursor), new Date(workEnd)]);
    for (const [gapStart, gapEnd] of gaps) {
      let cursorInGap = gapStart;
      while (
        workload.some(item => item.remaining > 0) &&
        gapEnd - cursorInGap >= Math.min(30, workload[pointer % workload.length]?.remaining || 30) * MINUTE
      ) {
        let attempts = 0;
        while (
          attempts < workload.length &&
          (workload[pointer % workload.length]?.remaining <= 0 ||
            workload[pointer % workload.length].dueAt <= cursorInGap)
        ) {
          pointer += 1;
          attempts += 1;
        }
        const item = workload[pointer % workload.length];
        if (!item || item.remaining <= 0 || item.dueAt <= cursorInGap) break;
        const chunk = Math.min(60, item.remaining, Math.floor((gapEnd - cursorInGap) / MINUTE));
        if (chunk < Math.min(30, item.remaining)) break;
        const startDate = new Date(cursorInGap);
        const endDate = new Date(startDate.getTime() + chunk * MINUTE);
        sessions.push({
          title: `Study: ${item.task.title}`,
          description: `Adaptive session for ${item.task.title}${item.task.course ? ` · ${item.task.course}` : ''}.`,
          startDate,
          endDate,
          category: 'study',
          itemType: 'event',
          autoGenerated: true,
          relatedTaskId: String(item.task._id || item.task.id),
          course: item.task.course || ''
        });
        occupied.push([startDate, endDate]);
        cursorInGap = new Date(endDate.getTime() + 15 * MINUTE);
        item.remaining -= chunk;
        pointer += 1;
      }
    }
  }
  return {
    sessions,
    unscheduledTasks: workload
      .filter(item => item.remaining > 0)
      .map(item => ({
        id: String(item.task._id || item.task.id),
        title: item.task.title,
        remainingMinutes: item.remaining,
        dueDate: item.task.startDate
      }))
  };
}

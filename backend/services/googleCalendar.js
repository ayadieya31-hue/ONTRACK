import { createHash } from 'node:crypto';
import CalendarEvent from '../models/CalendarEvent.js';
import { isDbReady, memoryStore } from '../config/db.js';

export function googleCalendarConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function googleCalendarRedirectUri(req) {
  return process.env.GOOGLE_REDIRECT_URI || `${req.protocol}://${req.get('host')}/api/calendar/google/callback`;
}

function googleEventId(event, userId) {
  return (
    event.googleEventId ||
    `ot${createHash('sha256')
      .update(`${userId}:${event._id || event.id}`)
      .digest('hex')
      .slice(0, 40)}`
  );
}

async function getAccessToken(user) {
  if (!user.googleCalendarRefreshToken || !googleCalendarConfigured())
    throw new Error('Google Calendar is not connected.');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: user.googleCalendarRefreshToken,
      grant_type: 'refresh_token'
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.access_token)
    throw new Error(data.error_description || 'Google Calendar authorization expired. Please reconnect your account.');
  return data.access_token;
}

function toGoogleEvent(event) {
  const isStudySession = event.category === 'study' && event.itemType !== 'task';
  return {
    summary: event.title,
    description: [event.description, `OnTrack ${event.itemType === 'task' ? 'deadline' : 'study calendar item'}.`]
      .filter(Boolean)
      .join('\n\n'),
    start: { dateTime: new Date(event.startDate).toISOString() },
    end: { dateTime: new Date(event.endDate).toISOString() },
    reminders: {
      useDefault: false,
      overrides: isStudySession
        ? [
            { method: 'popup', minutes: 10 },
            { method: 'popup', minutes: 0 }
          ]
        : [
            { method: 'popup', minutes: 1440 },
            { method: 'popup', minutes: 60 },
            { method: 'popup', minutes: 0 }
          ]
    }
  };
}

async function saveGoogleId(event, userId, id) {
  event.googleEventId = id;
  event.syncedToGoogle = true;
  if (isDbReady() && event._id)
    await CalendarEvent.updateOne(
      { _id: event._id, user: userId },
      { $set: { googleEventId: id, syncedToGoogle: true } }
    );
  else if (!isDbReady() && event.id) {
    const item = memoryStore.calendarEvents.get(String(event.id));
    if (item?.userId === userId) {
      item.googleEventId = id;
      item.syncedToGoogle = true;
    }
  }
}

export async function syncGoogleEvent(event, user) {
  if (!user?.googleCalendarRefreshToken || !user?.googleCalendarSynced) return false;
  const token = await getAccessToken(user);
  const id = googleEventId(event, String(user._id || user.id));
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events/${id}`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  let exists = false;
  const lookup = await fetch(url, { headers });
  if (lookup.ok) exists = true;
  else if (lookup.status !== 404) throw new Error('Could not check the matching Google Calendar event.');
  const response = await fetch(exists ? url : 'https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: exists ? 'PUT' : 'POST',
    headers,
    body: JSON.stringify({ ...toGoogleEvent(event), id })
  });
  if (!response.ok)
    throw new Error('Google Calendar could not save this item. Check your connection and try syncing again.');
  await saveGoogleId(event, String(user._id || user.id), id);
  return true;
}

export async function deleteGoogleEvent(event, user) {
  if (!user?.googleCalendarRefreshToken || !user?.googleCalendarSynced) return false;
  const token = await getAccessToken(user);
  const id = googleEventId(event, String(user._id || user.id));
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/primary/events/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!response.ok && response.status !== 404 && response.status !== 410)
    throw new Error('Google Calendar could not remove this item.');
  return true;
}

export async function storeGoogleRefreshToken(user, token) {
  user.googleCalendarRefreshToken = token;
  user.googleCalendarSynced = true;
  if (isDbReady()) {
    user.markModified('googleCalendarRefreshToken');
    await user.save();
  } else if (user.id) memoryStore.users.set(user.id, user);
}

export async function disconnectGoogleCalendar(user) {
  user.googleCalendarRefreshToken = undefined;
  user.googleCalendarSynced = false;
  if (isDbReady()) {
    user.markModified('googleCalendarRefreshToken');
    await user.save();
  } else if (user.id) memoryStore.users.set(user.id, user);
}

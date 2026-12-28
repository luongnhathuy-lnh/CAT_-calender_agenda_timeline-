import {
  addDays,
  addMonths,
  addWeeks,
  endOfDay,
  parseISO,
  subMinutes,
} from 'date-fns';
import {
  Appointment,
  AppointmentFormPayload,
  AuthResponse,
  NotificationSettings,
  RecurrenceRule,
  RegisteredDevice,
  Reminder,
  User,
} from '@/types';
import { addMinutesIso, getTodayBaseIso } from '@/utils/dateUtils';

const STORAGE_KEYS = {
  USER: 'cat_mock_user',
  APPOINTMENTS: 'cat_mock_appointments_v2',
  SETTINGS: 'cat_mock_settings',
  DEVICES: 'cat_mock_devices',
};

const DEFAULT_USER: User = {
  id: 'usr-01',
  email: 'minh.nguyen@cat.dev',
  full_name: 'Nguyễn Nhật Minh',
  timezone: 'Asia/Ho_Chi_Minh',
  created_at: new Date().toISOString(),
  avatar_initials: 'NM',
};

const NO_RECURRENCE: RecurrenceRule = {
  frequency: 'none',
  interval: 1,
  end_type: 'never',
};

function buildReminders(
  appointmentId: string,
  startIso: string,
  offsets: AppointmentFormPayload['reminder_offsets'],
  channel: AppointmentFormPayload['reminder_channel']
): Reminder[] {
  const startDate = parseISO(startIso);
  return offsets.map((offset) => {
    const remindDate = subMinutes(startDate, offset);
    return {
      id: `rem-${appointmentId}-${offset}`,
      appointment_id: appointmentId,
      offset_minutes: offset,
      remind_at: remindDate.toISOString(),
      channel,
      status: remindDate.getTime() < Date.now() ? 'sent' : 'pending',
    };
  });
}

function advanceDateByRule(date: Date, rule: RecurrenceRule, stepIndex: number): Date {
  const step = stepIndex * Math.max(1, rule.interval || 1);
  if (rule.frequency === 'daily') return addDays(date, step);
  if (rule.frequency === 'weekly') return addWeeks(date, step);
  if (rule.frequency === 'monthly') return addMonths(date, step);
  return date;
}

function expandRecurringSeries(
  payload: AppointmentFormPayload,
  userId: string
): Appointment[] {
  const baseStart = parseISO(payload.start_time);
  const baseEnd = parseISO(payload.end_time || addMinutesIso(payload.start_time, 60));
  const durationMs = Math.max(15 * 60_000, baseEnd.getTime() - baseStart.getTime());
  const now = new Date().toISOString();
  const seriesId = `series-${Date.now()}`;
  const rule = payload.recurrence || NO_RECURRENCE;

  if (rule.frequency === 'none') {
    const id = `appt-${Date.now()}`;
    return [
      {
        id,
        user_id: userId,
        title: payload.title,
        description: payload.description,
        location: payload.location,
        start_time: baseStart.toISOString(),
        end_time: new Date(baseStart.getTime() + durationMs).toISOString(),
        category: payload.category,
        status: payload.status,
        recurrence: NO_RECURRENCE,
        reminders: buildReminders(
          id,
          baseStart.toISOString(),
          payload.reminder_offsets,
          payload.reminder_channel
        ),
        created_at: now,
        updated_at: now,
      },
    ];
  }

  const maxLimit =
    rule.end_type === 'after_count'
      ? Math.min(Math.max(1, rule.count || 5), 60)
      : 60;

  const endDateCutoff =
    rule.end_type === 'on_date' && rule.end_date
      ? endOfDay(parseISO(rule.end_date))
      : addDays(baseStart, 90);

  const createdList: Appointment[] = [];
  for (let i = 0; i < maxLimit; i++) {
    const occStart = advanceDateByRule(baseStart, rule, i);
    if (rule.end_type !== 'after_count' && occStart > endDateCutoff) {
      break;
    }
    const occStartIso = occStart.toISOString();
    const occEndIso = new Date(occStart.getTime() + durationMs).toISOString();
    const id = `appt-${Date.now()}-${i}`;
    createdList.push({
      id,
      user_id: userId,
      series_id: seriesId,
      title: payload.title,
      description: payload.description,
      location: payload.location,
      start_time: occStartIso,
      end_time: occEndIso,
      category: payload.category,
      status: payload.status,
      recurrence: rule,
      reminders: buildReminders(
        id,
        occStartIso,
        payload.reminder_offsets,
        payload.reminder_channel
      ),
      created_at: now,
      updated_at: now,
    });
  }

  return createdList;
}

function getInitialAppointments(): Appointment[] {
  const raw = localStorage.getItem(STORAGE_KEYS.APPOINTMENTS);
  if (raw) {
    try {
      return JSON.parse(raw) as Appointment[];
    } catch {
      // fallback to seed
    }
  }

  const nowIso = new Date().toISOString();
  const seed: Appointment[] = [
    {
      id: 'appt-1',
      user_id: DEFAULT_USER.id,
      series_id: 'series-daily-standup',
      title: 'Daily Team Standup',
      description: 'Quick 15-min blocker sync with frontend & backend engineers.',
      location: 'Google Meet',
      start_time: getTodayBaseIso(9, 0, 0),
      end_time: getTodayBaseIso(9, 30, 0),
      category: 'meeting',
      status: 'scheduled',
      recurrence: {
        frequency: 'daily',
        interval: 1,
        end_type: 'after_count',
        count: 5,
      },
      reminders: [],
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'appt-2',
      user_id: DEFAULT_USER.id,
      title: 'Backend Scheduler & Queue Architecture',
      description: 'Finalize BullMQ worker idempotency key and timezone cron handling.',
      location: 'Engineering Floor 3',
      start_time: getTodayBaseIso(14, 0, 0),
      end_time: getTodayBaseIso(15, 30, 0),
      category: 'work',
      status: 'scheduled',
      recurrence: NO_RECURRENCE,
      reminders: [],
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'appt-3',
      user_id: DEFAULT_USER.id,
      title: 'Dental Checkup / Khám nha khoa định kỳ',
      description: 'Bring previous X-ray notes.',
      location: 'CarePlus Clinic, District 1',
      start_time: getTodayBaseIso(17, 30, 0),
      end_time: getTodayBaseIso(18, 30, 0),
      category: 'health',
      status: 'scheduled',
      recurrence: NO_RECURRENCE,
      reminders: [],
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'appt-4',
      user_id: DEFAULT_USER.id,
      title: 'Weekly Design Critique',
      description: 'Review Calendar drag-and-drop micro-interactions & mobile nav.',
      location: 'Figma Huddle',
      start_time: getTodayBaseIso(10, 30, 1),
      end_time: getTodayBaseIso(11, 30, 1),
      category: 'meeting',
      status: 'scheduled',
      recurrence: {
        frequency: 'weekly',
        interval: 1,
        end_type: 'never',
      },
      reminders: [],
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'appt-5',
      user_id: DEFAULT_USER.id,
      title: 'Coffee catch-up with Linh',
      description: 'Discuss mobile Flutter companion app timeline.',
      location: 'The Workshop Coffee',
      start_time: getTodayBaseIso(16, 0, 2),
      end_time: getTodayBaseIso(17, 0, 2),
      category: 'personal',
      status: 'scheduled',
      recurrence: NO_RECURRENCE,
      reminders: [],
      created_at: nowIso,
      updated_at: nowIso,
    },
    {
      id: 'appt-6',
      user_id: DEFAULT_USER.id,
      title: 'Sprint Retrospective',
      description: 'Completed wrap-up from earlier this week.',
      location: 'Zoom',
      start_time: getTodayBaseIso(11, 0, -1),
      end_time: getTodayBaseIso(12, 0, -1),
      category: 'work',
      status: 'completed',
      recurrence: NO_RECURRENCE,
      reminders: [],
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  seed[0].reminders = buildReminders('appt-1', seed[0].start_time, [60, 15], 'both');
  seed[1].reminders = buildReminders('appt-2', seed[1].start_time, [15], 'push');
  seed[2].reminders = buildReminders('appt-3', seed[2].start_time, [1440, 60], 'email');
  seed[3].reminders = buildReminders('appt-4', seed[3].start_time, [60], 'both');
  seed[4].reminders = buildReminders('appt-5', seed[4].start_time, [15], 'push');

  localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(seed));
  return seed;
}

function getStoredUser(): User {
  const raw = localStorage.getItem(STORAGE_KEYS.USER);
  if (raw) {
    try {
      return JSON.parse(raw) as User;
    } catch {
      // fallback
    }
  }
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(DEFAULT_USER));
  return DEFAULT_USER;
}

function getStoredSettings(): NotificationSettings {
  const raw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
  if (raw) {
    try {
      return JSON.parse(raw) as NotificationSettings;
    } catch {
      // fallback
    }
  }
  const initial: NotificationSettings = {
    id: 'ns-01',
    user_id: DEFAULT_USER.id,
    morning_summary_time: '07:00',
    morning_summary_enabled: true,
    push_enabled: true,
    email_enabled: true,
  };
  localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(initial));
  return initial;
}

function getStoredDevices(): RegisteredDevice[] {
  const raw = localStorage.getItem(STORAGE_KEYS.DEVICES);
  if (raw) {
    try {
      return JSON.parse(raw) as RegisteredDevice[];
    } catch {
      // fallback
    }
  }
  return [];
}

const delay = (ms = 120) => new Promise((res) => setTimeout(res, ms));

export const mockBackend = {
  async login(email: string): Promise<AuthResponse> {
    await delay();
    const user = getStoredUser();
    const updatedUser: User = {
      ...user,
      email: email || user.email,
    };
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updatedUser));
    return {
      access_token: 'demo-jwt-access-token',
      refresh_token: 'demo-jwt-refresh-token',
      user: updatedUser,
    };
  },

  async register(payload: {
    email: string;
    full_name: string;
    timezone: string;
  }): Promise<AuthResponse> {
    await delay();
    const initials = payload.full_name
      .split(' ')
      .filter(Boolean)
      .slice(-2)
      .map((s) => s[0]?.toUpperCase() || '')
      .join('');
    const newUser: User = {
      id: `usr-${Date.now()}`,
      email: payload.email,
      full_name: payload.full_name,
      timezone: payload.timezone,
      created_at: new Date().toISOString(),
      avatar_initials: initials || 'CB',
    };
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(newUser));
    return {
      access_token: 'demo-jwt-access-token',
      refresh_token: 'demo-jwt-refresh-token',
      user: newUser,
    };
  },

  async updateProfile(partial: Partial<User>): Promise<User> {
    await delay();
    const current = getStoredUser();
    const updated = { ...current, ...partial };
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(updated));
    return updated;
  },

  async listAppointments(): Promise<Appointment[]> {
    await delay(80);
    return getInitialAppointments();
  },

  async getAppointment(id: string): Promise<Appointment | undefined> {
    await delay(60);
    return getInitialAppointments().find((a) => a.id === id);
  },

  async createAppointment(payload: AppointmentFormPayload): Promise<Appointment> {
    await delay();
    const list = getInitialAppointments();
    const createdBatch = expandRecurringSeries(payload, getStoredUser().id);
    const next = [...createdBatch, ...list];
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(next));
    return createdBatch[0];
  },

  async updateAppointment(
    id: string,
    payload: Partial<AppointmentFormPayload>
  ): Promise<Appointment> {
    await delay();
    const list = getInitialAppointments();
    const idx = list.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Appointment not found');
    const existing = list[idx];
    const start_time = payload.start_time ?? existing.start_time;
    const end_time = payload.end_time ?? existing.end_time;

    const reminders =
      payload.reminder_offsets !== undefined
        ? buildReminders(
            id,
            start_time,
            payload.reminder_offsets,
            payload.reminder_channel ?? existing.reminders[0]?.channel ?? 'both'
          )
        : existing.reminders.map((r) => ({
            ...r,
            remind_at: subMinutes(parseISO(start_time), r.offset_minutes).toISOString(),
          }));

    const updated: Appointment = {
      ...existing,
      title: payload.title ?? existing.title,
      description: payload.description ?? existing.description,
      location: payload.location ?? existing.location,
      start_time,
      end_time,
      category: payload.category ?? existing.category,
      status: payload.status ?? existing.status,
      recurrence: payload.recurrence ?? existing.recurrence ?? NO_RECURRENCE,
      reminders,
      updated_at: new Date().toISOString(),
    };
    list[idx] = updated;
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(list));
    return updated;
  },

  async deleteAppointment(id: string): Promise<void> {
    await delay();
    const next = getInitialAppointments().filter((a) => a.id !== id);
    localStorage.setItem(STORAGE_KEYS.APPOINTMENTS, JSON.stringify(next));
  },

  async getNotificationSettings(): Promise<NotificationSettings> {
    await delay(60);
    return getStoredSettings();
  },

  async updateNotificationSettings(
    partial: Partial<NotificationSettings>
  ): Promise<NotificationSettings> {
    await delay();
    const updated = { ...getStoredSettings(), ...partial };
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
    return updated;
  },

  async listDevices(): Promise<RegisteredDevice[]> {
    await delay(50);
    return getStoredDevices();
  },

  async registerDevice(
    device: Omit<RegisteredDevice, 'id' | 'registered_at'>
  ): Promise<RegisteredDevice> {
    await delay();
    const current = getStoredDevices();
    const created: RegisteredDevice = {
      ...device,
      id: `dev-${Date.now()}`,
      registered_at: new Date().toISOString(),
    };
    const next = [created, ...current.filter((d) => d.name !== device.name)];
    localStorage.setItem(STORAGE_KEYS.DEVICES, JSON.stringify(next));
    return created;
  },
};

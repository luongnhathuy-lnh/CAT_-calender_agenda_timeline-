import { Appointment, AppointmentFormPayload } from '@/types';
import { apiClient, IS_LIVE_API } from './apiClient';
import { mockBackend } from './mockBackend';

export const appointmentService = {
  async list(params?: { start?: string; end?: string }): Promise<Appointment[]> {
    if (!IS_LIVE_API) {
      return mockBackend.listAppointments();
    }
    const { data } = await apiClient.get<Appointment[]>('/appointments', { params });
    return data;
  },

  async getById(id: string): Promise<Appointment | undefined> {
    if (!IS_LIVE_API) {
      return mockBackend.getAppointment(id);
    }
    const { data } = await apiClient.get<Appointment>(`/appointments/${id}`);
    return data;
  },

  async create(payload: AppointmentFormPayload): Promise<Appointment> {
    if (!IS_LIVE_API) {
      return mockBackend.createAppointment(payload);
    }
    const { data } = await apiClient.post<Appointment>('/appointments', payload);
    return data;
  },

  async update(id: string, payload: Partial<AppointmentFormPayload>): Promise<Appointment> {
    if (!IS_LIVE_API) {
      return mockBackend.updateAppointment(id, payload);
    }
    const { data } = await apiClient.put<Appointment>(`/appointments/${id}`, payload);
    return data;
  },

  async remove(id: string): Promise<void> {
    if (!IS_LIVE_API) {
      return mockBackend.deleteAppointment(id);
    }
    await apiClient.delete(`/appointments/${id}`);
  },
};

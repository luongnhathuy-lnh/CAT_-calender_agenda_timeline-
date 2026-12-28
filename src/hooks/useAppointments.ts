import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { appointmentService } from '@/services/appointmentService';
import { AppointmentFormPayload } from '@/types';

export const APPOINTMENTS_QUERY_KEY = ['appointments'];

export function useAppointments() {
  return useQuery({
    queryKey: APPOINTMENTS_QUERY_KEY,
    queryFn: () => appointmentService.list(),
  });
}

export function useAppointmentDetail(id: string | undefined) {
  return useQuery({
    queryKey: [...APPOINTMENTS_QUERY_KEY, id],
    queryFn: () => (id ? appointmentService.getById(id) : Promise.resolve(undefined)),
    enabled: Boolean(id),
  });
}

export function useAppointmentMutations() {
  const queryClient = useQueryClient();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: APPOINTMENTS_QUERY_KEY });
  };

  const createMutation = useMutation({
    mutationFn: (payload: AppointmentFormPayload) => appointmentService.create(payload),
    onSuccess: invalidate,
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Partial<AppointmentFormPayload> }) =>
      appointmentService.update(id, payload),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => appointmentService.remove(id),
    onSuccess: invalidate,
  });

  return {
    createAppointment: createMutation,
    updateAppointment: updateMutation,
    deleteAppointment: deleteMutation,
  };
}

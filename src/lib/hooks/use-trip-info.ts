'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

// ---------------- local info ----------------

export type LocalInfo = {
  trip_id: string;
  timezone_offset: string;
  voltage: string;
  currency: string;
  tipping: string;
  emergency_number: string;
};

const LOCAL_COLUMNS = 'trip_id, timezone_offset, voltage, currency, tipping, emergency_number';

export function useLocalInfo(tripId: string | null | undefined) {
  return useQuery<LocalInfo | null>({
    queryKey: ['local-info', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('trip_local_info')
        .select(LOCAL_COLUMNS)
        .eq('trip_id', tripId)
        .maybeSingle();
      if (error) throw error;
      return (data as LocalInfo | null) ?? null;
    },
  });
}

export function useUpdateLocalInfo() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      trip_id,
      patch,
    }: {
      trip_id: string;
      patch: Partial<Omit<LocalInfo, 'trip_id'>>;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from('trip_local_info')
        .upsert({ trip_id, ...patch, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: ['local-info', vars.trip_id] });
    },
  });
}

// ---------------- emergency contacts ----------------

export type EmergencyContact = {
  id: string;
  trip_id: string;
  title: string;
  phone: string | null;
  note: string | null;
  sort_order: number;
  created_by: string | null;
  created_at: string;
};

const CONTACT_COLUMNS =
  'id, trip_id, title, phone, note, sort_order, created_by, created_at';

const contactsKey = (tripId: string) => ['emergency-contacts', tripId] as const;

export function useEmergencyContacts(tripId: string | null | undefined) {
  return useQuery<EmergencyContact[]>({
    queryKey: contactsKey(tripId ?? ''),
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('emergency_contacts')
        .select(CONTACT_COLUMNS)
        .eq('trip_id', tripId)
        .order('sort_order', { ascending: true })
        .order('created_at', { ascending: true });
      if (error) throw error;
      return (data ?? []) as EmergencyContact[];
    },
  });
}

export function useAddEmergencyContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      trip_id: string;
      title: string;
      phone: string | null;
      note: string | null;
      created_by: string;
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from('emergency_contacts')
        .insert({ ...input, sort_order: 100 });
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: contactsKey(vars.trip_id) });
    },
  });
}

export function useUpdateEmergencyContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      trip_id: string;
      patch: { title?: string; phone?: string | null; note?: string | null };
    }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('emergency_contacts').update(patch).eq('id', id);
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: contactsKey(vars.trip_id) });
    },
  });
}

export function useDeleteEmergencyContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id }: { id: string; trip_id: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.from('emergency_contacts').delete().eq('id', id);
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: contactsKey(vars.trip_id) });
    },
  });
}

// ---------------- notes ----------------

export function useTripNotes(tripId: string | null | undefined) {
  return useQuery<string>({
    queryKey: ['trip-notes', tripId],
    enabled: !!tripId,
    queryFn: async () => {
      const supabase = createSupabaseBrowserClient();
      const { data, error } = await supabase
        .from('trip_notes')
        .select('body')
        .eq('trip_id', tripId)
        .maybeSingle();
      if (error) throw error;
      return (data?.body as string | undefined) ?? '';
    },
  });
}

export function useUpdateTripNotes() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ trip_id, body }: { trip_id: string; body: string }) => {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase
        .from('trip_notes')
        .upsert({ trip_id, body, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSettled: (_d, _e, vars) => {
      qc.invalidateQueries({ queryKey: ['trip-notes', vars.trip_id] });
    },
  });
}

import { createClient } from 'npm:@supabase/supabase-js@2.117.2';
import { deleteAccountRequest, hasRecentPassword, OwnershipConflict } from './deletion.ts';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

Deno.serve(request => deleteAccountRequest(request, {
  async identify(token) {
    const { data, error } = await admin.auth.getUser(token);
    if (error && error.status && error.status >= 500) throw error;
    const uid = data.user?.id;
    return !error && uid && hasRecentPassword(token, uid) ? uid : null;
  },
  async purge(uid, deleteContent) {
    const { error } = await admin.rpc('purge_account_data', { p_user: uid, p_delete_content: deleteContent });
    if (error?.code === 'SX001') throw new OwnershipConflict();
    if (error) throw error;
  },
  async list(bucket, prefix, offset, limit) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { offset, limit, sortBy: { column: 'name', order: 'asc' } });
    if (error) throw error;
    return data;
  },
  async remove(bucket, paths) {
    const { error } = await admin.storage.from(bucket).remove(paths);
    if (error) throw error;
  },
  async deleteUser(uid) {
    const { error } = await admin.auth.admin.deleteUser(uid);
    if (error) throw error;
  },
}));

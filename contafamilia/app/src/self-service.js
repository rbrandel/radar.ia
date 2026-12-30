function fail(result) {
  if (result.error) throw result.error;
  return result.data;
}

export async function readPreferences(client, family, user) {
  if (!family || !user) return null;
  return fail(await client.from('financial_preferences').select('income,reserve,priority')
    .eq('household_id',family).eq('user_id',user).maybeSingle());
}

export async function writePreferences(client, family, user, profile) {
  const table = client.from('financial_preferences');
  if (!profile) return fail(await table.delete().eq('household_id',family).eq('user_id',user));
  return fail(await table.upsert({
    household_id:family, user_id:user, income:profile.income, reserve:profile.reserve, priority:profile.priority,
  },{onConflict:'household_id,user_id'}));
}

export async function readRemovalRequest(client,user){
  return fail(await client.from('account_removal_requests').select('requested_at').eq('user_id',user).maybeSingle());
}

export async function setRemovalRequest(client,user,requested){
  const table = client.from('account_removal_requests');
  if (!requested) return fail(await table.delete().eq('user_id',user));
  return fail(await table.upsert({user_id:user},{onConflict:'user_id',ignoreDuplicates:true}));
}

export async function acceptInvite(client, token) {
  return fail(await client.rpc('accept_household_invite',{invite_token:token}));
}

export async function inviteLink(client, family, email, appUrl) {
  const token = fail(await client.rpc('create_household_invite',{target_household:family,invite_email:email}));
  const url = new URL(appUrl);
  url.search = '';
  url.hash = 'convite=' + token;
  return url.href;
}

export function exportFamily(state,profile,familyName) {
  return {
    versao:1, familia:familyName, exportadoEm:new Date().toISOString(),
    contas:state.accounts, receitas:state.receitas, despesas:state.despesas,
    transferencias:state.transferencias, cartoes:state.cartao, metas:state.metas,
    previsoes:state.plano?.entries || [], minhasPreferencias:profile,
  };
}

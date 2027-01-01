import { useCallback, useState } from 'react';
import { Switch, Text, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useAppTheme } from '../hooks/useAppTheme';
import { supabase } from '../lib/supabase';
import ActionButton from './ActionButton';

export type ChildTeam = { submission_id: string; membership_id: string; team_id: string; first_name: string; last_name: string; team_name: string; club_name: string; age_group: string; season: string; relationship: string };
type Team = {team_id:string; team_name:string; club_name:string; age_group:string; season:string};
type Request = Team & {request_id:string; status:string};
type Incoming = {request_id:string; first_name:string; last_name:string; date_of_birth:string; relationship:string; applicant_name:string};
type Player = {membership_id:string; first_name:string; last_name:string; date_of_birth:string|null; registration_status:string; status:string; registration_number:string|null};
type Item = {id:string; opposition?:string; title?:string; kickoff_at?:string; starts_at?:string; venue?:string; status:string; schedule_version:number; availability_required:boolean; response:string; requires_reconfirmation:boolean};
async function rpc<T>(name:string, args:Record<string,unknown> = {}):Promise<T> {
  const {data,error} = await supabase.rpc(name,args);
  if(error) throw new Error(error.message);
  return data as T;
}
export const getChildTeams = () => rpc<ChildTeam[]>('pba_get_my_child_football_teams');
function message(e:unknown) {return e instanceof Error ? e.message : 'Unable to complete request.';}
function useWork() {
  const [busy,setBusy]=useState(false); const [error,setError]=useState('');
  async function run(fn:()=>Promise<void>) {if(busy)return;setBusy(true);setError('');try{await fn();}catch(e){setError(message(e));}finally{setBusy(false);}}
  return {busy,error,run};
}
export function ChildJoin({submissionId}:{submissionId:string}) {
  const {theme}=useAppTheme(); const [query,setQuery]=useState(''); const [teams,setTeams]=useState<Team[]>([]); const [requests,setRequests]=useState<Request[]>([]); const [searched,setSearched]=useState(false); const {busy,error,run}=useWork();
  const refresh=()=>rpc<Request[]>('pba_get_my_child_team_requests',{p_submission_id:submissionId}).then(setRequests);
  useFocusEffect(useCallback(()=>{let active=true;rpc<Request[]>('pba_get_my_child_team_requests',{p_submission_id:submissionId}).then(x=>{if(active)setRequests(x);}).catch(()=>{});return()=>{active=false;};},[submissionId]));
  return <View style={{gap:10}}><Text style={{color:theme.text,fontWeight:'700'}}>Team membership</Text>
    {requests.map(r=><View key={r.request_id} style={{gap:6}}><Text style={{color:theme.text}}>{r.team_name} · {r.season} — {r.status}</Text>{r.status==='pending'&&<ActionButton label="Withdraw request" disabled={busy} variant="neutral" onPress={()=>void run(async()=>{await rpc('pba_withdraw_child_team_request',{p_request_id:r.request_id});await refresh();})}/>}</View>)}
    <ActionButton label="Refresh requests" variant="neutral" disabled={busy} onPress={()=>void run(refresh)}/>
    {!requests.some(r=>r.status==='approved')&&<><TextInput value={query} onChangeText={v=>{setQuery(v);setTeams([]);setSearched(false);}} placeholder="Search team or club" placeholderTextColor={theme.placeholder} style={{color:theme.text,borderColor:theme.border,borderWidth:1,padding:12,borderRadius:8}}/><ActionButton label="Search teams" disabled={busy||query.trim().length<3} onPress={()=>void run(async()=>{setTeams(await rpc<Team[]>('pba_search_joinable_teams',{p_search:query.trim()}));setSearched(true);})}/>{searched&&!teams.length&&<Text style={{color:theme.secondaryText}}>No accepting teams found.</Text>}{teams.map(t=><View key={t.team_id} style={{gap:6}}><Text style={{color:theme.text}}>{t.team_name} · {t.club_name} · {t.age_group} · {t.season}</Text><ActionButton label="Request membership" disabled={busy||requests.some(r=>r.team_id===t.team_id&&r.status==='pending')} onPress={()=>void run(async()=>{await rpc('pba_request_child_team_membership',{p_submission_id:submissionId,p_team_id:t.team_id});await refresh();})}/></View>)}</>}
    {!!error&&<Text style={{color:theme.danger}}>{error}</Text>}</View>;
}
export function ManagerChildRequests({teamId,onReviewed}:{teamId:string;onReviewed:()=>void}) {
  const {theme}=useAppTheme(); const {busy,error,run}=useWork(); const [requests,setRequests]=useState<Incoming[]>([]); const [players,setPlayers]=useState<Player[]>([]); const [loaded,setLoaded]=useState(false); const [selected,setSelected]=useState(''); const [authority,setAuthority]=useState(false);const [eligible,setEligible]=useState(false);const [identity,setIdentity]=useState(false);const [existing,setExisting]=useState('');
  const refresh=useCallback(async()=>{const [r,p]=await Promise.all([rpc<Incoming[]>('pba_get_incoming_child_team_requests',{p_team_id:teamId}),rpc<Player[]>('get_team_players_with_positions',{p_team_id:teamId})]);setRequests(r);setPlayers(p);setLoaded(true);},[teamId]);
  const [loadError,setLoadError]=useState('');
  useFocusEffect(useCallback(()=>{let active=true;setLoaded(false);setLoadError('');Promise.all([rpc<Incoming[]>('pba_get_incoming_child_team_requests',{p_team_id:teamId}),rpc<Player[]>('get_team_players_with_positions',{p_team_id:teamId})]).then(([r,p])=>{if(active){setRequests(r);setPlayers(p);setLoaded(true);}}).catch(e=>{if(active)setLoadError(message(e));});return()=>{active=false;};},[teamId]));
  function reset(){setSelected('');setAuthority(false);setEligible(false);setIdentity(false);setExisting('');}
  const review= (approve:boolean)=>void run(async()=>{if(approve&&existing){await rpc('pba_approve_existing_child_membership',{p_request_id:selected,p_membership_id:existing,p_authority_checked:authority,p_identity_checked:identity,p_eligibility_checked:eligible});}else{await rpc('pba_review_child_team_request',{p_request_id:selected,p_approve:approve,p_authority_checked:authority,p_eligibility_checked:eligible});}reset();await refresh();onReviewed();});
  return <View style={{gap:10}}><Text style={{color:theme.text,fontWeight:'700'}}>Incoming player requests</Text><ActionButton label="Refresh requests" disabled={busy} onPress={()=>void run(refresh)}/>{!loaded&&!loadError&&<Text style={{color:theme.secondaryText}}>Loading requests…</Text>}{!!loadError&&!loaded&&<Text style={{color:theme.danger}}>{loadError}</Text>}{loaded&&!requests.length&&<Text style={{color:theme.secondaryText}}>No pending requests.</Text>}{loaded&&requests.map(r=><View key={r.request_id} style={{gap:8,borderWidth:1,borderColor:theme.border,padding:10,borderRadius:8}}><Text style={{color:theme.text}}>{r.first_name}{' '}{r.last_name} · {r.date_of_birth}</Text><Text style={{color:theme.secondaryText}}>{r.applicant_name} ({r.relationship})</Text><ActionButton label={selected===r.request_id?'Close review':'Review request'} disabled={busy} onPress={()=>{reset();if(selected!==r.request_id)setSelected(r.request_id);}}/>{selected===r.request_id&&<><Text style={{color:theme.text}}>Check evidence of parental authority and team eligibility before approval.</Text><ActionButton label={`${authority?'✓':'○'} Authority checked`} variant="neutral" onPress={()=>setAuthority(!authority)}/><ActionButton label={`${eligible?'✓':'○'} Eligibility checked`} variant="neutral" onPress={()=>setEligible(!eligible)}/><Text style={{color:theme.text}}>Existing provisional squad player (if applicable)</Text>{players.filter(p=>p.status==='active'&&p.registration_status==='pending'&&!p.registration_number&&p.date_of_birth===r.date_of_birth&&p.first_name.toLowerCase()===r.first_name.toLowerCase()&&p.last_name.toLowerCase()===r.last_name.toLowerCase()).map(p=><ActionButton key={p.membership_id} label={`${existing===p.membership_id?'✓ ':''}${p.first_name} ${p.last_name}`} variant="neutral" onPress={()=>{setExisting(existing===p.membership_id?'':p.membership_id);setIdentity(false);}}/>)}{!!existing&&<ActionButton label={`${identity?'✓':'○'} Same identity independently checked`} variant="neutral" onPress={()=>setIdentity(!identity)}/>}<ActionButton label={existing?'Approve existing player':'Approve new player'} disabled={busy||!authority||!eligible|| (!!existing&&!identity)} onPress={()=>review(true)}/><ActionButton label="Reject request" variant="danger" disabled={busy} onPress={()=>review(false)}/></>}</View>)}{!!error&&<Text style={{color:theme.danger}}>{error}</Text>}</View>;
}
export function ChildSchedule({child}:{child:ChildTeam}) {
 const {theme}=useAppTheme();const {busy,error,run}=useWork();const [schedule,setSchedule]=useState<{fixtures:Item[];events:Item[]}|null>(null);
 const refresh=async()=>{setSchedule(await rpc('pba_parent_schedule',{p_team_id:child.team_id,p_membership_id:child.membership_id}));};
 return <View style={{gap:8}}><ActionButton label={`Fixtures & training — ${child.first_name}`} disabled={busy} onPress={()=>void run(refresh)}/>{schedule&&<>{!schedule.fixtures.length&&!schedule.events.length&&<Text style={{color:theme.secondaryText}}>No upcoming fixtures or events.</Text>}{(['fixture','event'] as const).flatMap(kind=>(kind==='fixture'?schedule.fixtures:schedule.events).map(item=><View key={`${kind}:${item.id}`} style={{gap:6,borderColor:theme.border,borderWidth:1,padding:10,borderRadius:8}}><Text style={{color:theme.text,fontWeight:'700'}}>{item.opposition??item.title}</Text><Text style={{color:theme.text}}>{new Date(item.kickoff_at??item.starts_at??'').toLocaleString('en-GB')} · {item.status}</Text><Text style={{color:theme.secondaryText}}>{item.venue}</Text><Text style={{color:theme.text}}>{item.requires_reconfirmation?'Please reconfirm availability':item.response.replace(/_/g,' ')}</Text>{item.status==='scheduled'&&item.availability_required&&new Date(item.kickoff_at??item.starts_at??'').getTime()>Date.now()&&['available','unavailable','unsure'].map(response=><ActionButton key={response} label={response[0].toUpperCase()+response.slice(1)} variant={item.response===response?'success':'neutral'} disabled={busy} onPress={()=>void run(async()=>{await rpc('pba_parent_save_availability',{p_team_id:child.team_id,p_kind:kind,p_id:item.id,p_membership_id:child.membership_id,p_response:response,p_expected_version:item.schedule_version});await refresh();})}/>)}</View>))}</>}{!!error&&<Text style={{color:theme.danger}}>{error}</Text>}</View>;
}

export function TeamRequestSettings({teamId}:{teamId:string}) {
 const {theme}=useAppTheme(); const {busy,error,run}=useWork(); const [accepting,setAccepting]=useState<boolean|null>(null); const [loadError,setLoadError]=useState('');
 useFocusEffect(useCallback(()=>{let active=true;setAccepting(null);setLoadError('');supabase.from('teams').select('accepting_player_requests').eq('id',teamId).single().then(({data,error})=>{if(active){if(error)setLoadError(error.message);else setAccepting(data.accepting_player_requests);}});return()=>{active=false;};},[teamId]));
 return <View style={{gap:10,borderWidth:1,borderColor:theme.border,borderRadius:8,padding:12}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
   <View style={{flex:1,gap:4}}><Text style={{color:theme.text,fontWeight:'700'}}>Accept player requests</Text><Text style={{color:theme.secondaryText}}>Allow parents to find this team and request membership. Manager approval is still required.</Text></View>
   <Switch accessibilityLabel="Accept player requests" value={accepting===true} disabled={busy||accepting===null} onValueChange={value=>void run(async()=>{await rpc<boolean>('pba_set_team_accepting_player_requests',{p_team_id:teamId,p_accepting:value});const {data,error}=await supabase.from('teams').select('accepting_player_requests').eq('id',teamId).single();if(error)throw new Error(error.message);setAccepting(data.accepting_player_requests);})}/>
  </View>
  <Text style={{color:theme.text}}>{accepting===null?'Loading setting…':accepting?'Currently accepting requests':'Currently not accepting requests'}</Text>
  <Text style={{color:theme.secondaryText}}>This setting saves immediately. Existing requests are not cancelled.</Text>
  {!!loadError&&<Text style={{color:theme.danger}}>{loadError}</Text>}
  {!!error&&<Text style={{color:theme.danger}}>{error}</Text>}
 </View>;
}

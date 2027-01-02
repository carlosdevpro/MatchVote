import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { supabase } from '../lib/supabase';
import { useAppTheme } from '../hooks/useAppTheme';

type Player = {membership_id:string; first_name:string; last_name:string; shirt_number:number|null; removed:boolean};
type Event = {id:string; created_at:string; event_type:string; period:number; elapsed_seconds:number|null; player_membership_id:string|null; assist_membership_id:string|null; player_name:string|null; assist_name:string|null; status:string};
type Report = {team_name:string; opposition:string; status:string; clock_status:string; reporting_mode:string; current_period:number; minutes_per_period:number; elapsed_seconds:number; running_since:string|null; server_time:string; updated_at:string; team_score:number; opposition_score:number; players:Player[]; events:Event[]};
const types = [['goal','Goal'],['yellow_card','Yellow Card'],['red_card','Red Card'],['own_goal','Own Goal'],['penalty','Penalty']];
const pendingReports = new WeakSet<object>();
const sampleClock = (serverTime: string) => { const now = Date.now(); return { now, offset: Date.parse(serverTime) - now }; };
const label = (s:string)=>s.replace(/^opposition_/,'').replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
const eventLabel=(s:string)=>s.endsWith('second_yellow_card')?'Second Yellow – Red Card':label(s);
const symbol=(s:string)=>s.endsWith('second_yellow_card')?'🟨 🟥':s.endsWith('yellow_card')?'🟨':s.endsWith('red_card')?'🟥':s.endsWith('penalty_missed')?'◎':'⚽';
const eventTime=(e:Event)=>e.elapsed_seconds===null?'':`${String(Math.floor(e.elapsed_seconds/60)).padStart(2,'0')}:${String(e.elapsed_seconds%60).padStart(2,'0')}`;
const minute=(e:Event,duration:number)=>e.elapsed_seconds===null?'':`${(e.period-1)*duration+Math.floor(e.elapsed_seconds/60)+1}′`;

export default function PermanentMatchReport({teamId,fixtureId,onClose,onBackToFixtures}:{teamId:string;fixtureId:string;onClose:()=>void;onBackToFixtures:()=>void}) {
 const {theme}=useAppTheme();
 const [report,setReport]=useState<Report|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [minutes,setMinutes]=useState('30');
 const [durationOpen,setDurationOpen]=useState(false);
 const [now,setNow]=useState(0);
 const [offset,setOffset]=useState(0);
 const [event,setEvent]=useState('');
 const [player,setPlayer]=useState('');
 const [stage,setStage]=useState('');
 const [side,setSide]=useState('');
 const [editing,setEditing]=useState<Event|null>(null);
 const [retry,setRetry]=useState<{type:string;player:string;assist:string}|null>(null);
 const [request,setRequest]=useState('');
 const [confirm,setConfirm]=useState('');
 const [adjustOpen,setAdjustOpen]=useState(false);
 const [adjustment,setAdjustment]=useState(0);
 const [adjustEvents,setAdjustEvents]=useState(false);
 const [adjustVersion,setAdjustVersion]=useState('');
 const base={p_team_id:teamId,p_fixture_id:fixtureId};
 useEffect(()=>{let alive=true; void (async()=>{try{const r=await supabase.rpc('pba_staff_get_match_report',{p_team_id:teamId,p_fixture_id:fixtureId});if(!alive)return;if(r.error)throw new Error(r.error.message);const d=r.data as Report;setReport(d);setMinutes(String(d.minutes_per_period));const sample=sampleClock(d.server_time);setOffset(sample.offset);setNow(sample.now);}catch(e){if(alive)setError(e instanceof Error?e.message:'Unable to load report');}})();return()=>{alive=false;};},[teamId,fixtureId]);
 useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(timer);},[]);
 async function refresh(){const r=await supabase.rpc('pba_staff_get_match_report',base);if(r.error)throw new Error(r.error.message);const d=r.data as Report;setReport(d);const sample=sampleClock(d.server_time);setOffset(sample.offset);setNow(sample.now);setMinutes(String(d.minutes_per_period));return d;}
 async function run(fn:()=>Promise<void>){if(pendingReports.has(setBusy))return;pendingReports.add(setBusy);setBusy(true);setError('');try{await fn();}catch(e){setError(e instanceof Error?e.message:'Request failed');}finally{pendingReports.delete(setBusy);setBusy(false);}}
 async function clock(action:string){if(!report)return;let version=report.updated_at;
 if(action==='start'&&Number(minutes)!==report.minutes_per_period){const configured=await supabase.rpc('pba_staff_match_clock',{...base,p_action:'configure',p_minutes_per_half:Number(minutes),p_expected_updated_at:version});if(configured.error)throw new Error(configured.error.message);version=(configured.data as Report).updated_at;}
 const r=await supabase.rpc('pba_staff_match_clock',{...base,p_action:action,p_minutes_per_half:null,p_expected_updated_at:version});if(r.error){await refresh();throw new Error(r.error.message);}await refresh();}
 function closeModal(){setEvent('');setStage('');setEditing(null);setRetry(null);setConfirm('');}
 function begin(type:string){void run(async()=>{if(report?.clock_status==='running')await clock('pause');const id=globalThis.crypto?.randomUUID?.();if(!id)throw new Error('Secure event IDs unavailable on this device.');setRequest(id);setPlayer('');setSide('');setEditing(null);setRetry(null);setEvent(type);setStage('team');});}
 function saveEvent(type:string,p:string,a:string){setRetry({type,player:p,assist:a});void run(async()=>{if(!report)return;const r=editing?await supabase.rpc('pba_staff_edit_match_event',{...base,p_event_id:editing.id,p_expected_updated_at:report.updated_at,p_player_membership_id:p||null,p_assist_membership_id:a||null}):await supabase.rpc('pba_staff_record_match_event',{...base,p_event_type:type,p_request_id:request,p_expected_updated_at:report.updated_at,p_player_membership_id:p||null,p_assist_membership_id:a||null});if(r.error)throw new Error(r.error.message);closeModal();await refresh();});}
 function openEdit(e:Event){setEditing(e);setEvent(e.event_type);setPlayer(e.player_membership_id??'');setSide(e.event_type.startsWith('opposition_')?'away':'home');setStage('edit');setRetry(null);}
 const button=(text:string,fn:()=>void,disabled=false)=> <Pressable accessibilityRole="button" disabled={busy||disabled} onPress={fn} style={{padding:13,borderRadius:10,backgroundColor:theme.primary,opacity:busy||disabled?0.45:1,alignItems:'center'}}><Text style={{color:theme.onPrimary,fontWeight:'700'}}>{text}</Text></Pressable>;
 const action=(a:string)=>void run(()=>clock(a));
 const active=report?.status==='in_progress';
 const events=report?.events.filter(e=>e.status==='active')??[];
 const sequenceTime=(value:string)=>value.replace(/(\d{2}:\d{2}:\d{2})(?:\.(\d+))?([+-]\d{2}:\d{2}|Z)$/,(_,whole:string,fraction:string|undefined,zone:string)=>whole+'.'+(fraction??'').padEnd(6,'0')+zone);
 const priorEvents=editing?events.filter(e=>e.period<editing.period||(e.period===editing.period&&(sequenceTime(e.created_at)<sequenceTime(editing.created_at)||(sequenceTime(e.created_at)===sequenceTime(editing.created_at)&&e.id<editing.id)))):events;
 const booked=(id:string)=>priorEvents.some(e=>e.player_membership_id===id&&e.event_type==='yellow_card');
 const dismissed=(id:string)=>priorEvents.some(e=>e.player_membership_id===id&&['red_card','second_yellow_card'].includes(e.event_type));
 const elapsed=report?report.elapsed_seconds+(report.clock_status==='running'&&report.running_since?Math.max(0,Math.floor((now+offset-Date.parse(report.running_since))/1000)):0):0;
 const formatClock=(seconds:number)=>`${Math.floor(seconds/60).toString().padStart(2,'0')}:${(seconds%60).toString().padStart(2,'0')}`;
 const time=formatClock(elapsed);
 const regulationSeconds=(report?.minutes_per_period??30)*60;
 const stoppageSeconds=Math.max(0,elapsed-regulationSeconds);
 const regulationTime=formatClock(Math.min(elapsed,regulationSeconds));
 const corrected=elapsed+adjustment;
 const timedEvents=events.filter(e=>e.period===report?.current_period&&e.elapsed_seconds!==null);
 const invalidAdjustment=corrected<0||timedEvents.some(e=>{const t=(e.elapsed_seconds??0)+(adjustEvents?adjustment:0);return t<0||t>corrected;});
 function openAdjustment(){if(!report)return;setError('');setAdjustment(0);setAdjustEvents(false);setAdjustVersion(report.updated_at);setAdjustOpen(true);}
 function applyAdjustment(){if(!adjustment||invalidAdjustment)return;void run(async()=>{const r=await supabase.rpc('pba_staff_adjust_match_clock',{...base,p_adjustment_seconds:adjustment,p_expected_updated_at:adjustVersion,p_adjust_existing_events:adjustEvents});if(r.error)throw new Error(r.error.message);const d=r.data as Report;setReport(d);const sample=sampleClock(d.server_time);setOffset(sample.offset);setNow(sample.now);setAdjustOpen(false);});}
 return <ScrollView style={{flex:1,backgroundColor:theme.background}} contentContainerStyle={{padding:20,gap:12,paddingBottom:40}}>
 <Text style={{fontSize:26,fontWeight:'800',color:theme.text}}>Match Reporting</Text>
 {!!error&&<Text style={{color:theme.danger}}>{error}</Text>}
 {report&&<>
 <View style={{backgroundColor:theme.surface,borderColor:theme.border,borderWidth:1,borderRadius:16,padding:18,gap:10,alignItems:'center'}}>
 <Text style={{color:active&&report.reporting_mode==='live'?'#dc2626':theme.secondaryText,fontWeight:'700'}}>{report.status==='preparing'?'Ready to Start':report.status==='completed'?'Full Time':report.reporting_mode==='manual'?'MANUAL REPORTING':'● LIVE'}</Text>
 <View style={{flexDirection:'row',alignItems:'center',width:'100%',gap:8}}><Text style={{flex:1,textAlign:'center',color:theme.text,fontWeight:'700',fontSize:19}}>{report.team_name}</Text><Text style={{color:theme.text,fontSize:40,fontWeight:'800'}}>{report.team_score} – {report.opposition_score}</Text><Text style={{flex:1,textAlign:'center',color:theme.text,fontWeight:'700',fontSize:19}}>{report.opposition}</Text></View>
 {report.status!=='completed'&&<Text style={{color:theme.text}}>{report.status==='interval'?'Half Time':report.status==='preparing'?'Not Started':report.current_period===1?'First Half':'Second Half'}</Text>}
 {report.reporting_mode==='live'&&report.status!=='preparing'&&report.status!=='completed'&&<><View style={{minHeight:48,justifyContent:'center',alignItems:'center',flexDirection:'row',gap:4}}>{active&&<View style={{width:44}}/>}<Text style={{color:theme.primary,fontSize:32,fontWeight:'800',textAlign:'center',width:108,fontVariant:['tabular-nums']}}>{regulationTime}</Text>{active&&<Pressable accessibilityRole="button" accessibilityLabel="Adjust match clock" disabled={busy||!!event||!!confirm} onPress={openAdjustment} style={{width:44,minHeight:44,justifyContent:'center',alignItems:'flex-start'}}><Text style={{color:theme.primary,fontSize:22}}>✎</Text></Pressable>}</View>{stoppageSeconds>0&&<View style={{alignItems:'center',gap:2}}><Text style={{color:theme.danger,fontSize:23,fontWeight:'800',fontVariant:['tabular-nums']}}>+{formatClock(stoppageSeconds)}</Text><Text style={{color:theme.secondaryText}}>Stoppage Time</Text></View>}{active&&report.clock_status==='paused'&&<Text style={{color:theme.secondaryText}}>Paused</Text>}</>}
 {events.length>0&&<View style={{width:'100%',flexDirection:'row',borderTopWidth:1,borderColor:theme.border,paddingTop:12,gap:12}}>{['home','away'].map(t=><View key={t} style={{flex:1,gap:8}}>{events.slice().reverse().filter(e=>{const away=e.event_type.startsWith('opposition_');const own=e.event_type.endsWith('own_goal');return (own?!away:away)===(t==='away');}).map(e=><View key={e.id} style={{alignItems:t==='away'?'flex-end':'flex-start',gap:2}}><Text style={{color:theme.text,fontWeight:'600',fontSize:13}}>{symbol(e.event_type)} {e.event_type.endsWith('own_goal')?'Own Goal':e.player_name??eventLabel(e.event_type)} {minute(e,report.minutes_per_period)}{e.event_type.endsWith('penalty_scored')?' (P)':''}{e.event_type.endsWith('own_goal')&&e.player_name?` (${e.player_name})`:''}{e.player_name&&e.event_type.includes('card')?` · ${eventLabel(e.event_type)}`:''}{e.player_name&&e.event_type==='penalty_missed'?' · Penalty Missed':''}</Text>{e.assist_name&&<Text style={{color:theme.secondaryText,fontSize:12}}>Assist: {e.assist_name}</Text>}</View>)}</View>)}</View>}

 </View>
 {report.status==='preparing'&&<>
 <Text style={{color:theme.text}}>Minutes per half (live)</Text><Pressable accessibilityRole="button" accessibilityLabel="Minutes per half" accessibilityState={{expanded:durationOpen,disabled:busy}} disabled={busy} onPress={()=>setDurationOpen(open=>!open)} style={{borderColor:theme.border,borderWidth:1,padding:12,borderRadius:8,flexDirection:'row',justifyContent:'space-between',backgroundColor:theme.surface}}><Text style={{color:theme.text}}>{minutes} minutes</Text><Text style={{color:theme.secondaryText}}>{durationOpen?'▴':'▾'}</Text></Pressable>
 {durationOpen&&<View style={{borderColor:theme.border,borderWidth:1,borderRadius:8,backgroundColor:theme.surface}}>{[10,15,20,25,30,35,40,45].map(n=><Pressable key={n} accessibilityRole="button" accessibilityState={{selected:minutes===String(n)}} disabled={busy} onPress={()=>{setMinutes(String(n));setDurationOpen(false);}} style={{padding:12,backgroundColor:minutes===String(n)?theme.surfaceSecondary:theme.surface}}><Text style={{color:theme.text}}>{n} minutes{minutes===String(n)?' ✓':''}</Text></Pressable>)}</View>}
 <Text style={{color:theme.secondaryText}}>Total playing time: {Number(minutes)*2} minutes, excluding half-time.</Text>
 {button('Start Live Match',()=>{setDurationOpen(false);action('start');})}
 {button('Start Manual Match',()=>{setDurationOpen(false);action('start_manual');})}
 </>}
 {active&&!event&&<>
 {report.reporting_mode==='live'&&button(report.clock_status==='running'?'Pause Match':'Resume Match',()=>action(report.clock_status==='running'?'pause':'resume'))}
 <Text style={{color:theme.text,fontWeight:'700',fontSize:18}}>Record Event</Text>
 <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>{types.map(([k,l])=><Pressable key={k} accessibilityRole="button" disabled={busy} onPress={()=>begin(k)} style={{flexBasis:'30%',flexGrow:1,padding:14,borderRadius:10,borderWidth:1,borderColor:theme.border,backgroundColor:theme.surface,alignItems:'center',gap:7,opacity:busy?0.45:1}}>{k.includes('card')?<View style={{flexDirection:'row',gap:4}}><View style={{width:15,height:22,borderRadius:2,backgroundColor:k==='red_card'?'#d32f2f':'#e8bc21'}}/>{k==='second_yellow_card'&&<View style={{width:15,height:22,borderRadius:2,backgroundColor:'#d32f2f'}}/>}</View>:<Text style={{fontSize:23,color:theme.text}}>{k==='penalty'?'◎':'⚽'}</Text>}<Text style={{color:theme.text,fontWeight:'700'}}>{l}</Text></Pressable>)}</View>
 {button(report.current_period===1?'Half Time':'Full Time',()=>setConfirm(report.current_period===1?'half_time':'full_time'))}
 </>}
 {report.status==='interval'&&!event&&button('Start Second Half',()=>action('second_half'))}
 {(active||report.status==='interval')&&report.reporting_mode==='live'&&!event&&button('Switch to Manual Reporting',()=>setConfirm('switch_manual'))}
 <Modal visible={adjustOpen} transparent animationType="fade" onRequestClose={()=>{if(!busy)setAdjustOpen(false);}}>
 <View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',alignItems:'center',padding:20}}><View style={{width:'100%',maxWidth:480,maxHeight:'85%',backgroundColor:theme.surface,borderRadius:16,padding:16,gap:12}}>
 <ScrollView style={{flexGrow:0}} contentContainerStyle={{gap:12}}>
 <Text style={{color:theme.text,fontSize:21,fontWeight:'800'}}>Adjust Match Clock</Text>
 <Text style={{color:theme.secondaryText,textAlign:'center'}}>Current time: {time} · {report.clock_status==='running'?'Live':'Paused'}</Text>
 <Text style={{color:theme.primary,fontSize:32,fontWeight:'800',textAlign:'center'}}>{formatClock(Math.max(0,corrected))}</Text>
 <Text style={{color:theme.secondaryText,textAlign:'center'}}>Adjustment: {adjustment>0?'+':''}{adjustment} seconds</Text>
 {[60,10].map(step=><View key={step} style={{flexDirection:'row',gap:10}}>{[-step,step].map(delta=><View key={delta} style={{flex:1}}>{button(`${delta<0?'−':'+'} ${step===60?'1 Minute':'10 Seconds'}`,()=>setAdjustment(a=>a+delta),Math.abs(adjustment+delta)>5400||elapsed+adjustment+delta<0)}</View>)}</View>)}
 <Pressable accessibilityRole="checkbox" accessibilityState={{checked:adjustEvents,disabled:busy}} disabled={busy} onPress={()=>setAdjustEvents(v=>!v)} style={{flexDirection:'row',alignItems:'center',gap:10,padding:10,borderWidth:1,borderColor:theme.border,borderRadius:8}}><Text style={{color:theme.primary,fontSize:22}}>{adjustEvents?'☑':'☐'}</Text><View style={{flex:1}}><Text style={{color:theme.text,fontWeight:'700'}}>Adjust Existing Event Times</Text><Text style={{color:theme.secondaryText}}>Shift all timed events in this half by the same amount.</Text></View></Pressable>
 {invalidAdjustment&&<Text style={{color:theme.danger}}>This adjustment would create invalid event times or move the clock behind an existing event.</Text>}
 {!!error&&<Text style={{color:theme.danger}}>{error}</Text>}
 {button('Apply Adjustment',applyAdjustment,adjustment===0||invalidAdjustment)}
 {button('Cancel',()=>{setAdjustOpen(false);setError('');})}
 </ScrollView></View></View></Modal>
 <Modal visible={!!event||!!confirm} transparent animationType="fade" onRequestClose={()=>{if(!busy)closeModal();}}>
 <View style={{flex:1,backgroundColor:'#0008',justifyContent:'center',alignItems:'center',padding:20}}><View style={{width:'100%',maxWidth:480,maxHeight:'85%',backgroundColor:theme.surface,borderRadius:16,padding:16,gap:12}}>
 <Text style={{color:theme.text,fontSize:21,fontWeight:'800'}}>{confirm?'Confirm action':editing?'Edit event':label(event)}</Text>
 {!!error&&<Text style={{color:theme.danger}}>{error}</Text>}
 <ScrollView style={{flexGrow:0}} contentContainerStyle={{gap:8}}>
 {confirm?<><Text style={{color:theme.text}}>{confirm.startsWith('undo:')?'Remove this event?':label(confirm)+'?'}</Text>{button('Confirm',()=>{const a=confirm;void run(async()=>{if(a.startsWith('undo:')){const r=await supabase.rpc('pba_staff_void_match_event',{...base,p_event_id:a.slice(5),p_expected_updated_at:report.updated_at});if(r.error)throw new Error(r.error.message);closeModal();await refresh();}else{await clock(a);closeModal();}});})}</>:retry?<>{button('Retry save',()=>saveEvent(retry.type,retry.player,retry.assist))}</>:<>
 {editing&&<Text style={{color:theme.secondaryText}}>Half {editing.period}{editing.elapsed_seconds===null?'':` · ${Math.floor(editing.elapsed_seconds/60)}:${String(editing.elapsed_seconds%60).padStart(2,'0')}`} · Original time retained</Text>}
 {stage==='team'&&<><Text style={{color:theme.text}}>Which team?</Text>{button(report.team_name,()=>{setSide('home');setStage('player');})}{button(report.opposition,()=>{setSide('away');if(event==='penalty')setStage('outcome');else if(event==='yellow_card')setStage('opposition_booking');else saveEvent('opposition_'+event,'','');})}</>}
 {stage==='edit'&&<><Text style={{color:theme.text}}>{editing?.player_name??report.opposition}{editing?.assist_name?` · Assist: ${editing.assist_name}`:''}</Text>{side==='home'&&button('Change player',()=>setStage('player'))}{event==='goal'&&button('Change assist',()=>setStage('assist'))}{button('Remove event',()=>setConfirm('undo:'+editing?.id))}</>}
 {stage==='player'&&<><Text style={{color:theme.text}}>{event==='goal'?'Select goalscorer':event.startsWith('penalty')?'Select penalty taker':'Select player'}</Text>{report.players.filter(p=>!p.removed||p.membership_id===editing?.player_membership_id).map(p=><View key={p.membership_id}>{button(`${p.shirt_number??'–'} ${p.first_name} ${p.last_name}${dismissed(p.membership_id)?' · 🟥 Sent Off':booked(p.membership_id)?' · 🟨 Already Booked':''}`,()=>{setPlayer(p.membership_id);if(event==='goal')setStage('assist');else if(event==='penalty')setStage('outcome');else if(!editing&&event==='yellow_card'&&booked(p.membership_id))setStage('second_booking');else saveEvent(event,p.membership_id,'');},dismissed(p.membership_id)||(!!editing&&event==='yellow_card'&&booked(p.membership_id))||(event==='second_yellow_card'&&!booked(p.membership_id)))}</View>)}</>}
 {stage==='assist'&&<><Text style={{color:theme.text}}>Select assist</Text>{button('No assist',()=>saveEvent(event,player,''))}{report.players.filter(p=>(!p.removed||p.membership_id===editing?.assist_membership_id)&&p.membership_id!==player).map(p=><View key={p.membership_id}>{button(`${p.shirt_number??'–'} ${p.first_name} ${p.last_name}${dismissed(p.membership_id)?' · 🟥 Sent Off':''}`,()=>saveEvent(event,player,p.membership_id),dismissed(p.membership_id))}</View>)}</>}
 {stage==='opposition_booking'&&<><Text style={{color:theme.text}}>Is this the player’s first or second yellow card?</Text>{button('🟨 First Yellow Card',()=>saveEvent('opposition_yellow_card','',''))}{button('🟨 🟥 Second Yellow – Red Card',()=>saveEvent('opposition_second_yellow_card','',''))}</>}
 {stage==='second_booking'&&<><Text style={{color:theme.text}}>This player is already booked. A second yellow results in a sending-off.</Text>{button('🟨 🟥 Record Second Yellow – Red Card',()=>saveEvent('second_yellow_card',player,''))}</>}
 {stage==='outcome'&&<><Text style={{color:theme.text}}>Penalty outcome</Text>{['scored','missed'].map(o=><View key={o}>{button(o==='scored'?'Scored':'Missed',()=>saveEvent((side==='away'?'opposition_':'')+'penalty_'+o,player,''))}</View>)}</>}
 </>}
 </ScrollView>{button('Cancel',closeModal)}</View></View></Modal>
 {report.status!=='completed'&&<>
 <Text style={{color:theme.text,fontSize:18,fontWeight:'700'}}>Match Events</Text>
 {report.events.filter(e=>e.status==='active').map(e=><Pressable key={e.id} accessibilityRole="button" disabled={busy||!(active||report.status==='interval')} onPress={()=>openEdit(e)} style={{backgroundColor:theme.surface,padding:12,borderRadius:10,gap:5}}><Text style={{color:theme.text,fontWeight:'700'}}>{symbol(e.event_type)} {eventLabel(e.event_type)} · {e.player_name??(e.event_type.startsWith('opposition_')?report.opposition:report.team_name)}</Text><Text style={{color:theme.secondaryText}}>Half {e.period}{e.elapsed_seconds===null?'':` · ${eventTime(e)}`}{e.assist_name?` · Assist: ${e.assist_name}`:''}</Text>{(active||report.status==='interval')&&<Text style={{color:theme.primary}}>Edit Event ›</Text>}</Pressable>)}
 </>}
 </>}
 {button('Refresh Report',()=>void run(async()=>{await refresh();}))}
 {button(report?.status==='completed'?'Back to Fixtures':'Back to Squad',report?.status==='completed'?onBackToFixtures:onClose)}
 </ScrollView>;
}

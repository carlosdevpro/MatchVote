import { readVenues, type VenueData } from "./PermanentTeamVenues";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";
import ActionButton from "./ActionButton";
import { fontSize, layout, radius, spacing, type ThemeColours } from "../constants/appTheme";

type Mode = "fixtures" | "calendar" | "availability";
type Kind = "fixture" | "event";
type Entry = { teamName?: string | null; teamScore?: number | null; oppositionScore?: number | null; canViewReport?: boolean; id: string; kind: Kind; title: string; type: string; start: string; end: string | null; location: string; venue: string | null; notes: string | null; status: string; required: boolean; version: number; series?: string | null; allDay?: boolean; interval?: number | null };
type Fixture = { match_team_name?: string | null; team_score?: number | null; opposition_score?: number | null; can_view_match_report?: boolean; id: string; opposition: string; fixture_type: string; kickoff_at: string; meeting_at: string | null; location: string; venue: string | null; notes: string | null; status: string; schedule_version: number };
type Event = { id: string; title: string; event_type: string; starts_at: string; ends_at: string | null; venue: string | null; notes: string | null; status: string; availability_required: boolean; schedule_version: number; recurrence_series_id?: string | null; recurrence_interval_weeks?: number | null; all_day?: boolean };
type Player = { membership_id: string; first_name: string; last_name: string; response: string; requires_reconfirmation: boolean };
type Register = { schedule_version: number; players: Player[] };
type Draft = { venueMode?: string; venueId?: string; id: string | null; kind: Kind; title: string; type: string; start: string; end: string; location: string; venue: string; notes: string; status: string; required: boolean; version: number | null; series?: string | null; allDay?: boolean; repeat?: number; until?: string; scope?: string; requestId?: string };
const londonDate = (value: string) => { const parts = new Intl.DateTimeFormat("en-GB", {timeZone:"Europe/London",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(new Date(value)); const get=(key:string)=>parts.find(p=>p.type===key)?.value??""; return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}`; };
const eventDate = (e:Entry,value:string) => e.kind==="event"?londonDate(value):localDate(value);
const inclusiveEnd = (e:Entry) => e.end ? eventDate(e,e.allDay?new Date(new Date(e.end).getTime()-1).toISOString():e.end) : "";
const requestId = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return (c==="x"?n:(n&3)|8).toString(16);});
const localDate = (value: string | null) => { if (!value) return ""; const d = new Date(value); const pad = (n: number) => String(n).padStart(2,"0"); return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
function parseDate(value: string) { const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value.trim()); if (!m) throw new Error("Use YYYY-MM-DD HH:MM for dates and times."); const d = new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5]); if (!Number.isFinite(d.getTime()) || localDate(d.toISOString()) !== value.trim()) throw new Error("Enter a valid local date and time."); return d.toISOString(); }
function formatDateInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 6);
  return digits.match(/.{1,2}/g)?.join("/") ?? "";
}

function formatTimeInput(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.match(/.{1,2}/g)?.join(":") ?? "";
}

function displayMatchDate(value: string): string {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year.slice(-2)}`;
}

function parseMatchDate(value: string): string {
  if (!/^\d{2}\/\d{2}\/\d{2}$/.test(value)) {
    throw new Error("Enter the match date as DD/MM/YY.");
  }

  const [day, month, year] = value.split("/");
  const result = `20${year}-${month}-${day}`;
  const parsed = new Date(`${result}T00:00:00Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== result
  ) {
    throw new Error("Enter a valid match date.");
  }

  return result;
}

function formatFixtureText(value: string): string {
  return value
    .replace(
      /(^|[\s,./(-])([a-z])/g,
      (_, separator, letter) => separator + letter.toUpperCase(),
    )
    .replace(/\b(fc|afc|jfc|utd|uk)\b/gi, (word) => word.toUpperCase());
}

const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const fixtureOptions = ["league", "cup", "friendly", "tournament", "other"];
const eventOptions = [{value:"training",label:"Training Session"},{value:"tournament",label:"Tournament"},{value:"meeting",label:"Team Meeting"},{value:"social",label:"Social Event"},{value:"presentation",label:"Presentation"},{value:"other",label:"Other Event"}];
const message = (e: unknown) => e instanceof Error ? e.message : "Unable to complete the request.";
export default function PermanentFootballOperations({ teamId, mode }: { teamId: string; mode: Mode }) {
  const { user, session, isLoading, isPasswordRecovery } = useAuth();
  const scope = `${user?.id ?? ""}:${teamId}:${mode}`;
  if (isLoading) return <ActivityIndicator />;
  if (!session || !user) return <Redirect href="/sign-in" />;
  if (isPasswordRecovery) return <Redirect href="/reset-password" />;
  return <Operations key={scope} teamId={teamId} mode={mode} />;
}
function Operations({teamId,mode}: {teamId:string;mode:Mode}) {
  const router=useRouter(); const {theme}=useAppTheme();
  const styles = createStyles(theme);
  const [venueData,setVenueData]=useState<VenueData|null>(null);
  const [typeOpen,setTypeOpen]=useState(false);
  const [day,setDay]=useState(()=>localDate(new Date().toISOString()).slice(0,10));
  const [month,setMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1));
  const [showPast,setShowPast]=useState(false);
  const [nowMs,setNowMs]=useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const dateKey=(d:Date)=>localDate(d.toISOString()).slice(0,10);
  const moveMonth=(delta:number)=>{const next=new Date(month.getFullYear(),month.getMonth()+delta,1);setMonth(next);setDay(dateKey(next));};
  const today=()=>{const now=new Date();setMonth(new Date(now.getFullYear(),now.getMonth(),1));setDay(dateKey(now));};
  const occurs=(e:Entry,key:string)=>{const start=eventDate(e,e.start).slice(0,10);return start===key||(e.kind==="event"&&!!e.end&&start<=key&&eventDate(e,new Date(new Date(e.end).getTime()-1).toISOString()).slice(0,10)>=key);};
  const colour=(e:Entry)=>e.status==="cancelled"?theme.danger:e.status==="postponed"?theme.warning:e.status==="completed"?theme.secondaryText:e.kind==="fixture"?theme.primary:e.type==="training"?theme.success:"#9333ea";
  const offset=(month.getDay()+6)%7;
  const dayCount=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
  const [entries,setEntries]=useState<Entry[]>([]); const [season,setSeason]=useState(""); const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [draft,setDraft]=useState<Draft|null>(null); const [selected,setSelected]=useState<Entry|null>(null); const [register,setRegister]=useState<Register|null>(null); const active=useRef(false); const locked=useRef(false);
  const load=useCallback(async()=>{ const {data,error}=await supabase.rpc("pba_staff_schedule",{p_team_id:teamId}); if(error) throw new Error(error.message); const venues=await readVenues(teamId); if(active.current)setVenueData(venues); const result=data as {season:string;fixtures:Fixture[];events:Event[]}; const rows:Entry[]=[...result.fixtures.map(f=>({id:f.id,kind:"fixture" as const,title:f.opposition,type:f.fixture_type,start:f.kickoff_at,end:f.meeting_at,location:f.location,venue:f.venue,notes:f.notes,status:f.status,required:true,version:f.schedule_version,teamName:f.match_team_name,teamScore:f.team_score,oppositionScore:f.opposition_score,canViewReport:f.can_view_match_report})),...result.events.map(e=>({id:e.id,kind:"event" as const,title:e.title,type:e.event_type,start:e.starts_at,end:e.ends_at,location:"",venue:e.venue,notes:e.notes,status:e.status,required:e.availability_required,version:e.schedule_version,series:e.recurrence_series_id,allDay:e.all_day,interval:e.recurrence_interval_weeks}))]; if(active.current){setEntries(rows.sort((a,b)=>a.start.localeCompare(b.start)));setSeason(result.season);} },[teamId]);
  useFocusEffect(useCallback(()=>{active.current=true;setLoading(true);setError("");setEntries([]);setSeason("");setSelected(null);setRegister(null);setDraft(null);void load().catch(e=>{if(active.current)setError(message(e));}).finally(()=>{if(active.current)setLoading(false);});return()=>{active.current=false;};},[load,setSelected,setRegister,setDraft,setEntries,setSeason,setLoading,setError]));
  const run=useCallback(async(task:()=>Promise<void>)=>{if(locked.current)return;locked.current=true;setBusy(true);setError("");try{await task();}catch(e){if(active.current)setError(message(e));}finally{locked.current=false;if(active.current)setBusy(false);}},[]);
  function openDraft(kind:Kind,e?:Entry){setTypeOpen(false);setSelected(null);setRegister(null);setDraft(e?{...e,venueMode:"preserve",scope:"single",start:displayMatchDate(eventDate(e,e.start).slice(0,10))+" "+eventDate(e,e.start).slice(11),end:e.end?displayMatchDate(inclusiveEnd(e).slice(0,10))+" "+inclusiveEnd(e).slice(11):"",venue:e.venue??"",notes:e.notes??""}:{id:null,venueMode:venueData?.rules.some(r=>r.enabled&&(r.rule_type==="home_fixture"||(kind==="event"&&["training_default","training_seasonal"].includes(r.rule_type))))?"automatic":"manual",kind,title:"",type:kind==="fixture"?"league":"training",start:mode==="calendar"?displayMatchDate(day)+" ":"",end:"",location:"home",venue:"",notes:"",status:"scheduled",required:true,version:null,allDay:false,repeat:0,until:"",scope:"single",requestId:requestId()});}
  async function save(){if(!draft)return;await run(async()=>{
    const venueMode=draft.status==="cancelled"?"preserve":draft.venueMode??"manual";
    const venueArgs={p_venue_selection_mode:venueMode,p_venue_id:venueMode==="saved"?draft.venueId??null:null,p_manual_venue:venueMode==="manual"?draft.venue.trim()||null:null};
    if(draft.kind==="event"){
      const anchor=entries.find(e=>e.id===draft.id);
      if(draft.id&&anchor?.version!==draft.version)throw new Error("Event changed. Close and reopen the form.");
      const scope=draft.scope??"single";
      const common={p_team_id:teamId,p_title:draft.title,...venueArgs,p_notes:draft.notes.trim()||null,p_availability_required:draft.required};
      const times={p_start_time:draft.allDay||draft.status==="cancelled"?null:timePart(draft.start),p_end_time:draft.allDay||draft.status==="cancelled"?null:timePart(draft.end),p_all_day:!!draft.allDay};
      if(draft.id&&(draft.status==="cancelled"||scope!=="single")){
        if(!anchor)throw new Error("Refresh the calendar first.");
        const targets=entries.filter(e=>e.kind==="event"&&["scheduled","postponed"].includes(e.status)&&new Date(e.start).getTime()>nowMs&&(e.id===anchor.id||(scope!=="single"&&!!anchor.series&&e.series===anchor.series&&(scope==="series"||new Date(e.start)>=new Date(anchor.start)))));
        if(draft.status!=="cancelled"&&targets.some(e=>e.end&&inclusiveEnd(e).slice(0,10)!==eventDate(e,e.start).slice(0,10)))throw new Error("Edit multi-day sessions individually.");
        const versions=Object.fromEntries(targets.map(e=>[e.id,e.version]));
        const {error}=await supabase.rpc("pba_staff_update_event_series_with_venue",{...common,...times,p_event_id:draft.id,p_scope:scope,p_action:draft.status==="cancelled"?"cancel":"edit",p_expected_versions:versions});if(error)throw new Error(error.message);
      }else{
        const start=parseMatchDate(datePart(draft.start));const end=draft.repeat?start:parseMatchDate(datePart(draft.end)||datePart(draft.start));
        if(!draft.id&&draft.repeat){if(start<londonDate(new Date().toISOString()).slice(0,10))throw new Error("Choose a future start date.");if(end!==start)throw new Error("Recurring sessions must start and finish on the same day.");const {error}=await supabase.rpc("pba_staff_create_event_series_with_venue",{...common,...times,p_series_id:draft.requestId,p_type:draft.type,p_start_date:start,p_repeat_weeks:draft.repeat,p_repeat_until:parseMatchDate(draft.until??"")});if(error)throw new Error(error.message);}
        else{const {error}=await supabase.rpc("pba_staff_save_calendar_event_with_venue",{...common,...times,p_event_id:draft.id,p_type:draft.type,p_start_date:start,p_end_date:end,p_expected_version:draft.version});if(error)throw new Error(error.message);}
      }
    }else{const [day,time]=draft.start.split(" ");const start=parseDate(`${parseMatchDate(day)} ${time??""}`);const [,endTime]=draft.end.split(" ");const end=draft.end.trim()?parseDate(`${parseMatchDate(day)} ${endTime??""}`):null;if(!draft.title.trim()||!draft.type.trim())throw new Error("Enter a name and type.");if(end&&(end>start))throw new Error("Check the meeting or end time.");const {error}=await supabase.rpc("pba_staff_save_fixture_with_venue",{p_team_id:teamId,p_fixture_id:draft.id,p_opposition:draft.title,p_fixture_type:draft.type,p_kickoff_at:start,p_meeting_at:end,p_location:draft.location,...venueArgs,p_notes:draft.notes.trim()||null,p_status:draft.status,p_expected_version:draft.version});if(error)throw new Error(error.message);}
    if(active.current)setDraft(null);await load();});}
  async function readRegister(e:Entry){const {data,error}=await supabase.rpc("pba_staff_availability",{p_team_id:teamId,p_kind:e.kind,p_id:e.id});if(error)throw new Error(error.message);if(active.current)setRegister(data as Register);}
  function openRegister(e:Entry){setDraft(null);setSelected(e);setRegister(null);void run(()=>readRegister(e));}
  const panel={backgroundColor:theme.surface,borderColor:theme.border,borderWidth:1,borderRadius:12,padding:14,gap:10};
  
  const field=(label:string,value:string,onChange:(v:string)=>void,placeholder:string,multiline=false,numeric=false)=> <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput editable={!busy} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={theme.secondaryText} accessibilityLabel={label} multiline={multiline} autoCorrect={false} keyboardType={numeric?"number-pad":"default"} style={[styles.input,multiline&&styles.multilineInput]}/></View>;
  const change=(key:keyof Draft,value:string)=>setDraft(d=>d?{...d,[key]:value,...((key==="location"||key==="type")&&d.venueMode==="automatic"?{venueMode:"manual"}: {})}:d);
  const datePart=(value:string)=>value.split(" ")[0]??"";
  const timePart=(value:string)=>value.split(" ")[1]??"";
  const repeatCount=()=>{try{if(!draft?.repeat)return null;const start=Date.parse(parseMatchDate(datePart(draft.start)));const end=Date.parse(parseMatchDate(draft.until??""));const days=(end-start)/86400000;return days>=0&&days<=366?Math.floor(days/(7*draft.repeat))+1:null;}catch{return null;}};
  const options=draft?.kind==="fixture"?fixtureOptions.map(value=>({value,label:capitalise(value)})):eventOptions;
  const heading=mode==="fixtures"?"Fixtures":mode==="calendar"?"Team Calendar":"Availability";
  const upcoming=(e:Entry)=>new Date(e.kind==="event"&&e.end?e.end:e.start).getTime()>=nowMs&&e.status!=="completed"&&e.status!=="cancelled";
  const rows=entries.filter(e=>mode==="fixtures"?e.kind==="fixture"&&(showPast?!upcoming(e):upcoming(e)):mode==="availability"?e.required&&e.status==="scheduled"&&upcoming(e):occurs(e,day));
  function eventTiming(e:Entry) {
    const start=londonDate(e.start);
    const end=inclusiveEnd(e);
    const multi=!!end&&start.slice(0,10)!==end.slice(0,10);
    const dateLabel=(value:string)=>new Date(value.slice(0,10)+"T12:00:00Z").toLocaleDateString("en-GB",{timeZone:"UTC",weekday:"long",day:"numeric",month:"long",year:"numeric"});
    return <View style={{borderTopWidth:1,borderBottomWidth:1,borderColor:theme.border,paddingVertical:14,alignItems:"center",gap:6}}>
      <Text style={{fontSize:20,fontWeight:"700",color:theme.text,textAlign:"center"}}>{dateLabel(start)}</Text>
      <Text style={{fontSize:12,fontWeight:"600",color:theme.secondaryText}}>{e.allDay?"EVENT TIME":e.type.toLowerCase()==="training"?"TRAINING TIME":"EVENT TIME"}</Text>
      <Text style={{fontSize:32,fontWeight:"700",color:theme.primary,textAlign:"center"}}>{e.allDay?"All day":start.slice(11)+(end&&!multi?" – "+end.slice(11):"")}</Text>
      {multi&&<Text style={{fontSize:15,fontWeight:"600",color:theme.text,textAlign:"center"}}>Ends: {dateLabel(end)}{e.allDay?"":" · "+end.slice(11)}</Text>}
    </View>;
  }
  return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={{padding:16,gap:12,width:"100%",maxWidth:760,alignSelf:"center"}}>{!selected&&<><Text style={{fontSize:26,fontWeight:"bold",color:theme.text}}>{heading}</Text>{<ActionButton label={"Return to Team Dashboard"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>router.dismissTo({pathname:"/permanent-team-dashboard",params:{teamId}}))();}}/>}{!!season&&<Text style={{color:theme.secondaryText}}>Season {season}</Text>}</>}{!!error&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{error}</Text>}{(loading||busy)&&<ActivityIndicator color={theme.primary}/>}{!loading&&!selected&&!draft&&<ActionButton label={"Refresh"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>{void run(load);})();}}/>}
  {!loading&&!!season&&!draft&&!selected&&<>{mode==="calendar"&&<View style={panel}>
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous month" onPress={()=>moveMonth(-1)} style={{padding:12}}><Text style={{color:theme.primary,fontSize:26}}>‹</Text></Pressable>
      <Text style={{color:theme.text,fontSize:20,fontWeight:"bold"}}>{month.toLocaleDateString("en-GB",{month:"long",year:"numeric"})}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Next month" onPress={()=>moveMonth(1)} style={{padding:12}}><Text style={{color:theme.primary,fontSize:26}}>›</Text></Pressable>
    </View>
    <View style={{flexDirection:"row",flexWrap:"wrap"}}>
      {["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(w=><View key={w} style={{width:"14.2857%",alignItems:"center",paddingVertical:8}}><Text style={{color:theme.secondaryText,fontSize:12}}>{w}</Text></View>)}
      {Array.from({length:Math.ceil((offset+dayCount)/7)*7},(_,i)=>{const n=i-offset+1;if(n<1||n>dayCount)return <View key={`blank-${i}`} style={{width:"14.2857%",height:54}}/>;const key=dateKey(new Date(month.getFullYear(),month.getMonth(),n));const items=entries.filter(e=>occurs(e,key));const chosen=key===day;return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`${key}, ${items.length} events`} accessibilityState={{selected:chosen}} onPress={()=>setDay(key)} style={{width:"14.2857%",padding:2}}><View style={{minHeight:50,borderWidth:1,borderColor:key===dateKey(new Date())?theme.primary:theme.border,borderRadius:8,backgroundColor:chosen?theme.primary:theme.surface,alignItems:"center",justifyContent:"center",gap:4}}><Text style={{color:chosen?theme.onPrimary:theme.text,fontWeight:"600"}}>{n}</Text><View style={{flexDirection:"row",gap:3,alignItems:"center"}}>{items.slice(0,3).map(e=><View key={`${e.kind}:${e.id}`} style={{width:6,height:6,borderRadius:3,backgroundColor:chosen?theme.onPrimary:colour(e)}}/>)}{items.length>3&&<Text style={{fontSize:10,color:chosen?theme.onPrimary:theme.text}}>+</Text>}</View></View></Pressable>;})}
    </View>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:10}}>{[["Fixtures",theme.primary],["Training",theme.success],["Other events","#9333ea"],["Postponed",theme.warning],["Cancelled",theme.danger],["Completed",theme.secondaryText]].map(([label,c])=><View key={label} style={{flexDirection:"row",alignItems:"center",gap:4}}><View style={{width:8,height:8,borderRadius:4,backgroundColor:c}}/><Text style={{color:theme.secondaryText,fontSize:12}}>{label}</Text></View>)}</View>
    <ActionButton label="Return to Today" variant="neutral" onPress={today}/>
  </View>}
  {mode==="fixtures"&&<ActionButton label={"Create Fixture"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openDraft("fixture"))();}}/>}{mode==="calendar"&&<ActionButton label={"Create Training or Event"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openDraft("event"))();}}/>}{mode==="fixtures"&&<ActionButton label={showPast?"Show Upcoming Fixtures":"Show Previous Fixtures"} variant="neutral" onPress={()=>setShowPast(v=>!v)}/>}
  <Text style={styles.sectionTitle}>{mode==="calendar"?new Date(day+"T12:00:00").toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"}):mode==="fixtures"?(showPast?"Previous Fixtures":"Upcoming Fixtures"):"Upcoming Availability"}</Text>
  {!rows.length&&<Text style={{color:theme.text}}>{mode==="calendar"?"No events scheduled for this date.":"No entries to display."}</Text>}{rows.map(e=><View key={`${e.kind}:${e.id}`} style={panel}><Text style={{fontSize:18,fontWeight:"bold",color:theme.text}}>{e.title}</Text>{e.kind === "fixture" ? <>
    <Text style={{color:theme.secondaryText}}>{capitalise(e.type)} · {capitalise(e.location)} · {capitalise(e.status)}</Text>
    <View style={{borderTopWidth:1,borderBottomWidth:1,borderColor:theme.border,paddingVertical:14,alignItems:"center",gap:6}}>
      <Text style={{fontSize:20,fontWeight:"700",color:theme.text,textAlign:"center"}}>{new Date(e.start).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</Text>
      {e.status==="completed"?<>
      <Text style={{fontSize:12,fontWeight:"600",color:theme.secondaryText}}>FULL TIME</Text>
      <View style={{flexDirection:"row",alignItems:"center",width:"100%",gap:8}}>
        <Text style={{flex:1,fontSize:18,fontWeight:"700",color:theme.text,textAlign:"center"}}>{e.teamName??"Our Team"}</Text>
        <Text style={{fontSize:32,fontWeight:"700",color:theme.text}}>{e.teamScore!=null&&e.oppositionScore!=null?`${e.teamScore} – ${e.oppositionScore}`:"–"}</Text>
        <Text style={{flex:1,fontSize:18,fontWeight:"700",color:theme.text,textAlign:"center"}}>{e.title}</Text>
      </View>
      {e.teamScore==null&&<Text style={{color:theme.secondaryText}}>Result unavailable</Text>}
      </>:<><Text style={{fontSize:12,fontWeight:"600",color:theme.secondaryText}}>KICK-OFF</Text>
      <Text style={{fontSize:36,fontWeight:"700",color:theme.primary}}>{localDate(e.start).slice(11)}</Text>
      {!!e.end && <Text style={{fontSize:15,fontWeight:"600",color:theme.text}}>Meeting time: {localDate(e.end).slice(0,10) === localDate(e.start).slice(0,10) ? localDate(e.end).slice(11) : new Date(e.end).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}) + " " + localDate(e.end).slice(11)}</Text>}</>}
    </View>
    {!!e.venue && e.venue.trim().toLowerCase() !== e.location.trim().toLowerCase() && <Text style={{color:theme.text}}>{e.venue}</Text>}
  </> : <>
    <Text style={{color:theme.secondaryText}}>{capitalise(e.type)} · {capitalise(e.status)}{e.series?` · ${e.interval===2?"Fortnightly":"Weekly"}`:""}</Text>
    {eventTiming(e)}
    {!!e.venue && <View style={{gap:3}}><Text style={{fontSize:12,fontWeight:"600",color:theme.secondaryText}}>VENUE</Text><Text style={{color:theme.text}}>{e.venue}</Text></View>}
  </>}{!!e.notes&&<Text style={{color:theme.text}}>{e.notes}</Text>}{mode!=="availability"&&e.status!=="completed"&&(e.kind==="fixture"||(["scheduled","postponed"].includes(e.status)&&new Date(e.start).getTime()>nowMs))&&(mode==="fixtures"||e.kind==="event")&&<ActionButton label={"Edit"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openDraft(e.kind,e))();}}/>}{mode!=="availability"&&e.kind==="fixture"&&e.status==="completed"&&e.canViewReport&&<ActionButton label="View Match Report" variant="primary" onPress={()=>router.push({pathname:"/matchday-squad",params:{teamId,fixtureId:e.id,viewReport:"1"}})}/>}{mode==="calendar"&&e.kind==="fixture"&&e.status!=="completed"&&<ActionButton label="Manage Fixtures" variant="neutral" onPress={()=>router.push({pathname:"/fixtures",params:{teamId}})}/>}{mode==="availability"&&e.required&&e.status==="scheduled"&&<ActionButton label={"Player Availability"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openRegister(e))();}}/>}</View>)}</>}
  {draft&&<>
    <Text style={styles.title}>{draft.id?"Edit":"Create"} {draft.kind==="fixture"?"Fixture":"Event"}</Text>
    <View style={styles.card}><Text style={styles.sectionTitle}>{draft.kind==="fixture"?"Match Information":"Event Information"}</Text>
    {field(draft.kind==="fixture"?"Opposition *":"Event Title *",draft.title,v=>change("title",formatFixtureText(v)),draft.kind==="fixture"?"Enter opposition team":"Enter event title")}
    <Text style={styles.label}>{draft.kind==="fixture"?"Fixture Type":"Event Type"}</Text>
    {<ActionButton label={(options.find(o=>o.value===draft.type)?.label??capitalise(draft.type))+" ▾"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy&&(!draft.series||draft.scope==="single"))setTypeOpen(v=>!v);}}/>}
    {typeOpen&&options.map(o=><View key={o.value}>{<ActionButton label={o.label} variant={(draft.type===o.value)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>{change("type",o.value);setTypeOpen(false);})();}}/>}</View>)}
    {draft.kind==="fixture"&&<><Text style={styles.label}>Home or Away</Text>{["home","away","neutral"].map(v=><View key={v}>{<ActionButton label={capitalise(v)} variant={(draft.location===v)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>change("location",v))();}}/>}</View>)}</>}
    </View><View style={styles.card}><Text style={styles.sectionTitle}>Date and Times</Text>
    {draft.kind==="event"&&<>
      {!!draft.series&&<><Text style={styles.label}>Apply changes to</Text>{[["single","This session only"],["following","This and following sessions"],["series","All future sessions"]].map(([value,label])=><ActionButton key={value} label={label} variant={draft.scope===value?"primary":"neutral"} onPress={()=>{if(!busy){setTypeOpen(false);setDraft(d=>d?{...d,scope:value,type:value!=="single"?(entries.find(e=>e.id===d.id)?.type??d.type):d.type}:d);}}}/>)}</>}
      <ActionButton label={`All-day event: ${draft.allDay?"Yes":"No"}`} variant={draft.allDay?"primary":"neutral"} onPress={()=>{if(!busy)setDraft(d=>d?{...d,allDay:!d.allDay}:d);}}/>
      {!draft.id&&<><Text style={styles.label}>Repeat</Text>{[[0,"Does not repeat"],[1,"Every week"],[2,"Every two weeks"]].map(([value,label])=><ActionButton key={value} label={String(label)} variant={draft.repeat===value?"primary":"neutral"} onPress={()=>{if(!busy)setDraft(d=>d?{...d,repeat:Number(value)}:d);}}/>)}{!!draft.repeat&&field("Repeat until *",draft.until??"",v=>change("until",formatDateInput(v)),"DD/MM/YY",false,true)}{!!draft.repeat&&<Text style={styles.description}>{repeatCount()!==null?`${repeatCount()} sessions planned. `:"Enter valid start and repeat-until dates. "}Up to 53 sessions, within one year. Each session has its own availability.</Text>}</>}
    </>}
    {(draft.kind==="fixture"||draft.scope==="single")&&field(draft.kind==="fixture"?"Match Date *":"Start Date *",datePart(draft.start),v=>change("start",formatDateInput(v)+" "+timePart(draft.start)),"DD/MM/YY",false,true)}
    {!draft.allDay&&field(draft.kind==="fixture"?"Kick-off Time *":"Start Time *",timePart(draft.start),v=>change("start",datePart(draft.start)+" "+formatTimeInput(v)),"HH:MM — 24-hour format",false,true)}
    {draft.kind==="event"&&draft.scope==="single"&&!draft.repeat&&field("End Date",datePart(draft.end),v=>change("end",formatDateInput(v)+" "+timePart(draft.end)),"DD/MM/YY",false,true)}
    {!draft.allDay&&field(draft.kind==="fixture"?"Meet Time":"End Time",timePart(draft.end),v=>change("end",v?(draft.kind==="fixture"?datePart(draft.start):datePart(draft.end)||datePart(draft.start))+" "+formatTimeInput(v):""),"HH:MM",false,true)}
    </View><View style={styles.card}><Text style={styles.sectionTitle}>Venue Information</Text>{draft.status==="cancelled"?<Text style={styles.description}>Cancellation retains the existing venue.</Text>:<>{(draft.id?["preserve","automatic","saved","manual"]:["automatic","saved","manual"]).filter(v=>v!=="automatic"||(draft.kind==="fixture"?draft.location==="home":draft.type==="training")).map(v=><ActionButton key={v} label={v==="preserve"?"Keep existing venue":v==="automatic"?"Use automatic venue":v==="saved"?"Choose saved venue":"Enter venue manually"} disabled={busy} variant={draft.venueMode===v?"primary":"neutral"} onPress={()=>setDraft(d=>d?{...d,venueMode:v}:d)}/>)}{draft.venueMode==="preserve"&&<Text style={styles.description}>{draft.venue||"No venue set"}</Text>}{draft.venueMode==="automatic"&&<Text style={styles.description}>Uses the configured rule for each session date. If no rule matches, choose a saved or manual venue.</Text>}{draft.venueMode==="saved"&&<>{venueData?.venues.filter(v=>v.status==="active").map(v=><ActionButton key={v.id} label={v.name} disabled={busy} variant={draft.venueId===v.id?"primary":"neutral"} onPress={()=>setDraft(d=>d?{...d,venueId:v.id}:d)}/>)}{!venueData?.venues.some(v=>v.status==="active")&&<Text style={styles.description}>No saved venues. Add one in Team Settings or enter a manual venue.</Text>}</>}{draft.venueMode==="manual"&&field("Venue",draft.venue,v=>change("venue",formatFixtureText(v)),"Enter venue name")}</>}</View>
    <View style={styles.card}><Text style={styles.sectionTitle}>Additional Information</Text>{field(draft.kind==="fixture"?"Match Notes":"Event Notes",draft.notes,v=>change("notes",v.replace(/(^\s*|\.\s+)([a-z])/g,(_,prefix,letter)=>prefix+letter.toUpperCase())),"Additional information for players",true)}
    {draft.kind==="event"&&<ActionButton label={`Availability required: ${draft.required?"Yes":"No"}`} variant={(draft.required)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>setDraft(d=>d?{...d,required:!d.required}:d))();}}/>}
    {draft.id&&(draft.kind==="fixture"?["scheduled","postponed","cancelled"]:[entries.find(e=>e.id===draft.id)?.status??"scheduled","cancelled"]).map(v=><View key={v}>{<ActionButton label={capitalise(v)} variant={(draft.status===v)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>change("status",v))();}}/>}</View>)}</View>
    <View style={styles.notice}><Text style={styles.description}>Important scheduling changes will require players to reconfirm their availability.</Text></View>
    {!!error&&<Text style={styles.errorText}>{error}</Text>}{<ActionButton label={draft.id?(draft.status==="cancelled"?"Confirm Cancellation":"Save Changes"):draft.kind==="fixture"?"Create Fixture":"Create Event"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>void save())();}}/>}{<ActionButton label={"Close without saving"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>setDraft(null))();}}/>}
  </>}
  {selected&&<View style={panel}>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setSelected(null);setRegister(null);}} style={{paddingVertical:10}}><Text style={{color:theme.primary,fontWeight:"600"}}>‹ Back to {heading}</Text></Pressable>
    <Text style={styles.title}>Player Availability</Text>
    <Text style={styles.sectionTitle}>{selected.kind==="fixture"?`vs ${selected.title}`:selected.title}</Text>
    {selected.kind==="event"?eventTiming(selected):<Text style={styles.description}>{new Date(selected.start).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})} · {selected.kind==="fixture"?"Kick-off":"Starts"}: {new Date(selected.start).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",hour12:false})}</Text>}
    {selected.kind==="event"&&!!selected.venue&&<Text style={{color:theme.text}}>{selected.venue}</Text>}
    {register&&<>
      <View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",rowGap:8}}>
        {([ ["available","Available",theme.success], ["unavailable","Unavailable",theme.danger], ["unsure","Unsure",theme.warning], ["no_response","No response",theme.secondaryText] ] as const).map(([value,label,colour])=><View key={value} style={{width:"49%",borderWidth:1,borderColor:theme.border,borderRadius:8,padding:12,alignItems:"center"}}><Text style={{fontSize:24,fontWeight:"bold",color:colour}}>{register.players.filter(p=>p.response===value).length}</Text><Text style={{color:theme.text,fontSize:12}}>{label}</Text></View>)}
      </View>
      <View style={{flexDirection:"row",justifyContent:"space-between"}}><Text style={styles.label}>Response progress</Text><Text style={styles.description}>{register.players.filter(p=>p.response!=="no_response").length} of {register.players.length}</Text></View>
      <View style={{height:6,borderRadius:3,backgroundColor:theme.surfaceSecondary,overflow:"hidden"}}><View style={{height:6,backgroundColor:theme.primary,width:`${register.players.length?100*register.players.filter(p=>p.response!=="no_response").length/register.players.length:0}%`}}/></View>
    </>}
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={styles.sectionTitle}>Squad Players{register?` (${register.players.length})`:""}</Text><Pressable accessibilityRole="button" accessibilityLabel="Refresh responses" disabled={busy} onPress={()=>{void run(()=>readRegister(selected));}} style={{padding:12}}><Text style={{color:theme.primary,fontSize:24}}>↻</Text></Pressable></View>
    {register&&<View style={{width:"100%",borderWidth:1,borderColor:theme.border,borderRadius:8,overflow:"hidden"}}>
      <View style={{flexDirection:"row",backgroundColor:theme.surfaceSecondary,padding:10,gap:8}}><Text style={{flex:1.4,color:theme.text,fontWeight:"bold"}}>Player</Text><Text style={{flex:1,color:theme.text,fontWeight:"bold"}}>Availability</Text></View>
      {register.players.map(p=><View key={p.membership_id} style={{flexDirection:"row",padding:10,gap:8,borderTopWidth:1,borderTopColor:theme.border,alignItems:"center"}}><Text style={{flex:1.4,color:theme.text}}>{p.first_name} {p.last_name}</Text><View style={{flex:1}}><Text style={{color:p.response==="available"?theme.success:p.response==="unavailable"?theme.danger:p.response==="unsure"?theme.warning:theme.secondaryText}}>{p.response==="no_response"?"No response":capitalise(p.response)}</Text>{p.requires_reconfirmation&&<Text style={{color:theme.warning,fontSize:11}}>Reconfirmation required</Text>}</View></View>)}
      {!register.players.length&&<Text style={styles.description}>No active players.</Text>}
    </View>}
    {selected.kind==="fixture"&&selected.status==="scheduled"&&register&&(()=>{const ukDay=(value:string|number)=>new Date(value).toLocaleDateString("en-GB",{timeZone:"Europe/London"});const isMatchday=ukDay(selected.start)===ukDay(nowMs);return <><ActionButton label="Select Matchday Squad" vectorIcon={isMatchday?undefined:"lock"} disabled={busy||!isMatchday} variant="primary" onPress={()=>{if(!busy&&isMatchday)router.push({pathname:"/matchday-squad",params:{teamId,fixtureId:selected.id}});}}/>{!isMatchday&&<Text style={styles.description}>{new Date(selected.start).getTime()>nowMs?`Squad selection opens on ${new Date(selected.start).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",timeZone:"Europe/London"})} at 00:00 (UK time).`:"Squad selection is closed."}</Text>}</>;})()}
  </View>}
  </ScrollView>;
}

function createStyles(theme: ThemeColours) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },

    container: {
      width: "100%",
      maxWidth: layout.screenMaxWidth,
      alignSelf: "center",
      padding: spacing.xl,
      paddingBottom: spacing.xxxl,
      gap: spacing.lg,
    },

    title: {
      fontSize: fontSize.xxl,
      fontWeight: "bold",
      color: theme.text,
    },

    sectionTitle: {
      fontSize: fontSize.lg,
      fontWeight: "bold",
      color: theme.text,
    },

    description: {
      fontSize: fontSize.sm,
      color: theme.secondaryText,
      lineHeight: 22,
    },

    card: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: radius.lg,
      padding: spacing.lg,
      gap: spacing.md,
    },

    field: {
      gap: spacing.sm,
    },

    label: {
      color: theme.text,
      fontSize: fontSize.sm,
      fontWeight: "600",
    },

    input: {
      backgroundColor: theme.background,
      borderColor: theme.border,
      borderWidth: 1,
      borderRadius: radius.md,
      padding: spacing.md,
      color: theme.text,
      fontSize: fontSize.md,
      minHeight: 48,
    },

    multilineInput: {
      minHeight: 90,
      textAlignVertical: "top",
    },

    options: {
      gap: spacing.sm,
    },

    notice: {
      backgroundColor: theme.surfaceSecondary,
      borderRadius: radius.md,
      padding: spacing.lg,
    },

    errorText: {
      color: "#DC2626",
      fontWeight: "600",
      fontSize: fontSize.sm,
    },

    successIcon: {
      fontSize: 48,
      color: theme.success,
      textAlign: "center",
    },
  });
}

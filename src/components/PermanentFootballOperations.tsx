import { useCallback, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { Redirect, useFocusEffect, useRouter } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";
import ActionButton from "./ActionButton";
import { fontSize, layout, radius, spacing, type ThemeColours } from "../constants/appTheme";

type Mode = "fixtures" | "calendar" | "availability";
type Kind = "fixture" | "event";
type Entry = { id: string; kind: Kind; title: string; type: string; start: string; end: string | null; location: string; venue: string | null; notes: string | null; status: string; required: boolean; version: number };
type Fixture = { id: string; opposition: string; fixture_type: string; kickoff_at: string; meeting_at: string | null; location: string; venue: string | null; notes: string | null; status: string; schedule_version: number };
type Event = { id: string; title: string; event_type: string; starts_at: string; ends_at: string | null; venue: string | null; notes: string | null; status: string; availability_required: boolean; schedule_version: number };
type Player = { membership_id: string; first_name: string; last_name: string; response: string; requires_reconfirmation: boolean };
type Register = { schedule_version: number; players: Player[] };
type Draft = { id: string | null; kind: Kind; title: string; type: string; start: string; end: string; location: string; venue: string; notes: string; status: string; required: boolean; version: number | null };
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
  const [typeOpen,setTypeOpen]=useState(false);
  const [entries,setEntries]=useState<Entry[]>([]); const [season,setSeason]=useState(""); const [loading,setLoading]=useState(true); const [busy,setBusy]=useState(false); const [error,setError]=useState(""); const [draft,setDraft]=useState<Draft|null>(null); const [selected,setSelected]=useState<Entry|null>(null); const [register,setRegister]=useState<Register|null>(null); const active=useRef(false); const locked=useRef(false);
  const load=useCallback(async()=>{ const {data,error}=await supabase.rpc("pba_staff_schedule",{p_team_id:teamId}); if(error) throw new Error(error.message); const result=data as {season:string;fixtures:Fixture[];events:Event[]}; const rows:Entry[]=[...result.fixtures.map(f=>({id:f.id,kind:"fixture" as const,title:f.opposition,type:f.fixture_type,start:f.kickoff_at,end:f.meeting_at,location:f.location,venue:f.venue,notes:f.notes,status:f.status,required:true,version:f.schedule_version})),...result.events.map(e=>({id:e.id,kind:"event" as const,title:e.title,type:e.event_type,start:e.starts_at,end:e.ends_at,location:"",venue:e.venue,notes:e.notes,status:e.status,required:e.availability_required,version:e.schedule_version}))]; if(active.current){setEntries(rows.sort((a,b)=>a.start.localeCompare(b.start)));setSeason(result.season);} },[teamId]);
  useFocusEffect(useCallback(()=>{active.current=true;setLoading(true);setError("");setEntries([]);setSeason("");setSelected(null);setRegister(null);setDraft(null);void load().catch(e=>{if(active.current)setError(message(e));}).finally(()=>{if(active.current)setLoading(false);});return()=>{active.current=false;};},[load,setSelected,setRegister,setDraft,setEntries,setSeason,setLoading,setError]));
  const run=useCallback(async(task:()=>Promise<void>)=>{if(locked.current)return;locked.current=true;setBusy(true);setError("");try{await task();}catch(e){if(active.current)setError(message(e));}finally{locked.current=false;if(active.current)setBusy(false);}},[]);
  function openDraft(kind:Kind,e?:Entry){setTypeOpen(false);setSelected(null);setRegister(null);setDraft(e?{...e,start:displayMatchDate(localDate(e.start).slice(0,10))+" "+localDate(e.start).slice(11),end:e.end?displayMatchDate(localDate(e.end).slice(0,10))+" "+localDate(e.end).slice(11):"",venue:e.venue??"",notes:e.notes??""}:{id:null,kind,title:"",type:kind==="fixture"?"league":"training",start:"",end:"",location:"home",venue:"",notes:"",status:"scheduled",required:true,version:null});}
  async function save(){if(!draft)return;await run(async()=>{const [day,time]=draft.start.split(" ");const start=parseDate(`${parseMatchDate(day)} ${time??""}`);const [endDay,endTime]=draft.end.split(" ");const end=draft.end.trim()?parseDate(`${parseMatchDate(draft.kind==="fixture"?day:endDay)} ${endTime??""}`):null;if(!draft.title.trim()||!draft.type.trim())throw new Error("Enter a name and type.");if(end&&(draft.kind==="fixture"?end>start:end<start))throw new Error("Check the meeting or end time.");const {error}=await supabase.rpc("pba_staff_save_schedule",{p_team_id:teamId,p_kind:draft.kind,p_id:draft.id,p_title:draft.title,p_type:draft.type,p_start:start,p_end:end,p_location:draft.kind==="fixture"?draft.location:null,p_venue:draft.venue.trim()||null,p_notes:draft.notes.trim()||null,p_status:draft.status,p_availability_required:draft.required,p_expected_version:draft.version});if(error)throw new Error(error.message);if(active.current)setDraft(null);await load();});}
  async function readRegister(e:Entry){const {data,error}=await supabase.rpc("pba_staff_availability",{p_team_id:teamId,p_kind:e.kind,p_id:e.id});if(error)throw new Error(error.message);if(active.current)setRegister(data as Register);}
  function openRegister(e:Entry){setDraft(null);setSelected(e);setRegister(null);void run(()=>readRegister(e));}
  const panel={backgroundColor:theme.surface,borderColor:theme.border,borderWidth:1,borderRadius:12,padding:14,gap:10};
  
  const field=(label:string,value:string,onChange:(v:string)=>void,placeholder:string,multiline=false,numeric=false)=> <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput editable={!busy} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={theme.secondaryText} accessibilityLabel={label} multiline={multiline} autoCorrect={false} keyboardType={numeric?"number-pad":"default"} style={[styles.input,multiline&&styles.multilineInput]}/></View>;
  const change=(key:keyof Draft,value:string)=>setDraft(d=>d?{...d,[key]:value}:d);
  const datePart=(value:string)=>value.split(" ")[0]??"";
  const timePart=(value:string)=>value.split(" ")[1]??"";
  const options=draft?.kind==="fixture"?fixtureOptions.map(value=>({value,label:capitalise(value)})):eventOptions;
  const heading=mode==="fixtures"?"Fixtures":mode==="calendar"?"Team Calendar":"Availability";
  const rows=entries.filter(e=>mode==="fixtures"?e.kind==="fixture":mode==="availability"?e.required&&e.status==="scheduled":true);
  return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={{padding:16,gap:12,width:"100%",maxWidth:760,alignSelf:"center"}}>{!selected&&<><Text style={{fontSize:26,fontWeight:"bold",color:theme.text}}>{heading}</Text>{<ActionButton label={"Return to Team Dashboard"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>router.dismissTo({pathname:"/permanent-team-dashboard",params:{teamId}}))();}}/>}{!!season&&<Text style={{color:theme.secondaryText}}>Season {season}</Text>}</>}{!!error&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{error}</Text>}{(loading||busy)&&<ActivityIndicator color={theme.primary}/>}{!loading&&!selected&&<ActionButton label={"Refresh"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>{void run(load);})();}}/>}
  {!loading&&!!season&&!draft&&!selected&&<>{mode!=="availability"&&<ActionButton label={"Create Fixture"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openDraft("fixture"))();}}/>}{mode==="calendar"&&<ActionButton label={"Create Training or Event"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openDraft("event"))();}}/>}{!rows.length&&<Text style={{color:theme.text}}>No entries yet.</Text>}{rows.map(e=><View key={`${e.kind}:${e.id}`} style={panel}><Text style={{fontSize:18,fontWeight:"bold",color:theme.text}}>{e.title}</Text>{e.kind === "fixture" ? <>
    <Text style={{color:theme.secondaryText}}>{capitalise(e.type)} · {capitalise(e.location)} · {capitalise(e.status)}</Text>
    <View style={{borderTopWidth:1,borderBottomWidth:1,borderColor:theme.border,paddingVertical:14,alignItems:"center",gap:6}}>
      <Text style={{fontSize:20,fontWeight:"700",color:theme.text,textAlign:"center"}}>{new Date(e.start).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})}</Text>
      <Text style={{fontSize:12,fontWeight:"600",color:theme.secondaryText}}>KICK-OFF</Text>
      <Text style={{fontSize:36,fontWeight:"700",color:theme.primary}}>{localDate(e.start).slice(11)}</Text>
      {!!e.end && <Text style={{fontSize:15,fontWeight:"600",color:theme.text}}>Meeting time: {localDate(e.end).slice(0,10) === localDate(e.start).slice(0,10) ? localDate(e.end).slice(11) : new Date(e.end).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}) + " " + localDate(e.end).slice(11)}</Text>}
    </View>
    {!!e.venue && e.venue.trim().toLowerCase() !== e.location.trim().toLowerCase() && <Text style={{color:theme.text}}>{e.venue}</Text>}
  </> : <>
    <Text style={{color:theme.text}}>{capitalise(e.type)} · {capitalise(e.status)} · {localDate(e.start)}</Text>
    {!!e.venue && <Text style={{color:theme.text}}>{e.venue}</Text>}
    {!!e.end && <Text style={{color:theme.text}}>Ends: {localDate(e.end)}</Text>}
  </>}{!!e.notes&&<Text style={{color:theme.text}}>{e.notes}</Text>}{mode!=="availability"&&e.status!=="completed"&&<ActionButton label={"Edit"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openDraft(e.kind,e))();}}/>}{e.required&&e.status==="scheduled"&&<ActionButton label={"Player Availability"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>openRegister(e))();}}/>}</View>)}</>}
  {draft&&<>
    <Text style={styles.title}>{draft.id?"Edit":"Create"} {draft.kind==="fixture"?"Fixture":"Event"}</Text>
    <View style={styles.card}><Text style={styles.sectionTitle}>{draft.kind==="fixture"?"Match Information":"Event Information"}</Text>
    {field(draft.kind==="fixture"?"Opposition *":"Event Title *",draft.title,v=>change("title",formatFixtureText(v)),draft.kind==="fixture"?"Enter opposition team":"Enter event title")}
    <Text style={styles.label}>{draft.kind==="fixture"?"Fixture Type":"Event Type"}</Text>
    {<ActionButton label={(options.find(o=>o.value===draft.type)?.label??capitalise(draft.type))+" ▾"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>setTypeOpen(v=>!v))();}}/>}
    {typeOpen&&options.map(o=><View key={o.value}>{<ActionButton label={o.label} variant={(draft.type===o.value)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>{change("type",o.value);setTypeOpen(false);})();}}/>}</View>)}
    {draft.kind==="fixture"&&<><Text style={styles.label}>Home or Away</Text>{["home","away","neutral"].map(v=><View key={v}>{<ActionButton label={capitalise(v)} variant={(draft.location===v)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>change("location",v))();}}/>}</View>)}</>}
    </View><View style={styles.card}><Text style={styles.sectionTitle}>Date and Times</Text>
    {field(draft.kind==="fixture"?"Match Date *":"Start Date *",datePart(draft.start),v=>change("start",formatDateInput(v)+" "+timePart(draft.start)),"DD/MM/YY",false,true)}
    {field(draft.kind==="fixture"?"Kick-off Time *":"Start Time *",timePart(draft.start),v=>change("start",datePart(draft.start)+" "+formatTimeInput(v)),"HH:MM — 24-hour format",false,true)}
    {draft.kind==="event"&&field("End Date",datePart(draft.end),v=>change("end",formatDateInput(v)+" "+timePart(draft.end)),"DD/MM/YY",false,true)}
    {field(draft.kind==="fixture"?"Meet Time":"End Time",timePart(draft.end),v=>change("end",v?(draft.kind==="fixture"?datePart(draft.start):datePart(draft.end)||datePart(draft.start))+" "+formatTimeInput(v):""),"HH:MM",false,true)}
    </View><View style={styles.card}><Text style={styles.sectionTitle}>Venue Information</Text>{field("Venue",draft.venue,v=>change("venue",formatFixtureText(v)),"Enter venue name")}</View>
    <View style={styles.card}><Text style={styles.sectionTitle}>Additional Information</Text>{field(draft.kind==="fixture"?"Match Notes":"Event Notes",draft.notes,v=>change("notes",v.replace(/(^\s*|\.\s+)([a-z])/g,(_,prefix,letter)=>prefix+letter.toUpperCase())),"Additional information for players",true)}
    {draft.kind==="event"&&<ActionButton label={`Availability required: ${draft.required?"Yes":"No"}`} variant={(draft.required)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>setDraft(d=>d?{...d,required:!d.required}:d))();}}/>}
    {draft.id&&["scheduled","postponed","cancelled"].map(v=><View key={v}>{<ActionButton label={capitalise(v)} variant={(draft.status===v)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>change("status",v))();}}/>}</View>)}</View>
    <View style={styles.notice}><Text style={styles.description}>Important scheduling changes will require players to reconfirm their availability.</Text></View>
    {!!error&&<Text style={styles.errorText}>{error}</Text>}{<ActionButton label={draft.id?"Save Changes":draft.kind==="fixture"?"Create Fixture":"Create Event"} variant={(true)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>void save())();}}/>}{<ActionButton label={"Close without saving"} variant={(false)?"primary":"neutral"} onPress={()=>{if(!busy)(()=>setDraft(null))();}}/>}
  </>}
  {selected&&<View style={panel}>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setSelected(null);setRegister(null);}} style={{paddingVertical:10}}><Text style={{color:theme.primary,fontWeight:"600"}}>‹ Back to {heading}</Text></Pressable>
    <Text style={styles.title}>Player Availability</Text>
    <Text style={styles.sectionTitle}>{selected.kind==="fixture"?`vs ${selected.title}`:selected.title}</Text>
    <Text style={styles.description}>{new Date(selected.start).toLocaleDateString("en-GB",{weekday:"long",day:"numeric",month:"long",year:"numeric"})} · {selected.kind==="fixture"?"Kick-off":"Starts"}: {new Date(selected.start).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit",hour12:false})}</Text>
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
    {selected.kind==="fixture"&&selected.status==="scheduled"&&register&&<ActionButton label="Select Matchday Squad" variant="primary" onPress={()=>{if(!busy)router.push({pathname:"/matchday-squad",params:{teamId,fixtureId:selected.id}});}}/>}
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

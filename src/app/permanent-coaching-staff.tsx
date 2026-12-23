import { useCallback, useRef, useState } from "react";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, Text, TextInput, View, StyleSheet } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";
import ActionButton from "../components/ActionButton";
import ConfirmationModal from "../components/ConfirmationModal";
type Role = "manager" | "assistant_manager";
const roleName = (role: string) => role === "manager" ? "Manager" : "Assistant Manager";
const message = (e: unknown) => e && typeof e === "object" && "message" in e ? String(e.message) : "Something went wrong. Please retry.";
const styles = StyleSheet.create({container:{width:"100%",maxWidth:600,alignSelf:"center",padding:24,paddingBottom:48,gap:16},card:{borderWidth:1,borderRadius:14,padding:18,gap:12},heading:{fontSize:24,fontWeight:"bold"},title:{fontSize:18,fontWeight:"bold"},input:{borderWidth:1,borderRadius:10,padding:14,fontSize:22,letterSpacing:3}});
type Staff={staff_id:string;user_id:string;first_name:string;last_name:string;role:Role};
type Request={request_id:string;first_name:string;last_name:string;requested_role:Role};
export default function CoachingStaff(){
 const {session,isLoading,isPasswordRecovery}=useAuth();const {teamId}=useLocalSearchParams<{teamId:string}>();
 if(isLoading)return <ActivityIndicator/>;if(!session)return <Redirect href="/sign-in"/>;if(isPasswordRecovery)return <Redirect href="/reset-password"/>;
 return <StaffForm key={`${session.user.id}:${teamId}`} userId={session.user.id} teamId={typeof teamId==="string"?teamId:""}/>;
}
function StaffForm({userId,teamId}:{userId:string;teamId:string}){
 const {theme}=useAppTheme();const router=useRouter();const [team,setTeam]=useState("");const [role,setRole]=useState<Role|null>(null);const [staff,setStaff]=useState<Staff[]>([]);const [requests,setRequests]=useState<Request[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [busy,setBusy]=useState(false);const [reload,setReload]=useState(0);const [confirm,setConfirm]=useState<{id:string;kind:"approve"|"decline"|"remove";name:string}|null>(null);const lock=useRef(false);
 useFocusEffect(useCallback(()=>{let active=true;setLoading(true);setRole(null);setStaff([]);setRequests([]);setConfirm(null);setError("");
 async function load(){try{const m=await supabase.from("team_staff").select("role").eq("team_id",teamId).eq("user_id",userId).eq("status","active").maybeSingle();if(m.error)throw m.error;if(!m.data||!["manager","assistant_manager"].includes(m.data.role))throw new Error("You do not have access to this team.");const t=await supabase.from("teams").select("name").eq("id",teamId).eq("status","active").single();if(t.error)throw t.error;const s=await supabase.rpc("get_team_coaching_staff",{p_team_id:teamId});if(s.error)throw s.error;let pending:Request[]=[];if(m.data.role==="manager"){const r=await supabase.rpc("get_team_staff_requests",{p_team_id:teamId});if(r.error)throw r.error;pending=(r.data??[]) as Request[];}if(active){setTeam(t.data.name);setStaff((s.data??[]) as Staff[]);setRequests(pending);setRole(m.data.role as Role);}}catch(e){if(active)setError(message(e));}finally{if(active)setLoading(false);}}
 void load();return()=>{active=false;};},[teamId,userId,reload]));
 async function act(){if(!confirm||role!=="manager"||lock.current||loading)return;lock.current=true;setBusy(true);setError("");setNotice("");try{const result=confirm.kind==="remove"?await supabase.rpc("remove_team_staff_member",{p_staff_id:confirm.id}):await supabase.rpc("review_team_staff_request",{p_request_id:confirm.id,p_approve:confirm.kind==="approve"});if(result.error)throw result.error;setNotice(confirm.kind==="remove"?"Staff member removed.":confirm.kind==="approve"?"Request approved.":"Request declined.");}catch(e){setNotice(message(e));}finally{setConfirm(null);setReload(n=>n+1);lock.current=false;setBusy(false);}}
 const card=[styles.card,{backgroundColor:theme.surface,borderColor:theme.border}];
 return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={styles.container}>
 <Text style={[styles.heading,{color:theme.primary}]}>Coaching Staff</Text>
 {!!notice&&<Text style={{color:theme.text}}>{notice}</Text>}{!!error&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{error}</Text>}
 {loading?<ActivityIndicator color={theme.primary}/>:role&&<><Text style={[styles.title,{color:theme.text}]}>{team}</Text>
 {staff.map(s=><View key={s.staff_id} style={card}><Text style={[styles.title,{color:theme.text}]}>{s.first_name} {s.last_name}{s.user_id===userId?" (You)":""}</Text><Text style={{color:theme.secondaryText}}>{roleName(s.role)}</Text>{role==="manager"&&s.role==="assistant_manager"&&s.user_id!==userId&&<ActionButton label="Remove Staff Member" variant="danger" onPress={()=>{if(!busy)setConfirm({id:s.staff_id,kind:"remove",name:`${s.first_name} ${s.last_name}`});}}/>}</View>)}
 {role==="manager"&&<><Text style={[styles.title,{color:theme.text}]}>Pending Joining Requests ({requests.length})</Text>{requests.length===0&&<Text style={{color:theme.secondaryText}}>No pending requests.</Text>}{requests.map(r=><View key={r.request_id} style={card}><Text style={[styles.title,{color:theme.text}]}>{r.first_name} {r.last_name}</Text><Text style={{color:theme.text}}>Requested role: {roleName(r.requested_role)}</Text>{(["approve","decline"] as const).map(kind=><ActionButton key={kind} label={kind==="approve"?"Approve":"Decline"} variant={kind==="approve"?"success":"danger"} onPress={()=>{if(!busy)setConfirm({id:r.request_id,kind,name:`${r.first_name} ${r.last_name} (${roleName(r.requested_role)})`});}}/>)}</View>)}</>}
 {confirm&&<ConfirmationModal visible title={confirm.kind==="approve"?"Approve joining request?":confirm.kind==="decline"?"Decline joining request?":"Remove staff member?"} message={confirm.kind==="approve"?`${confirm.name} will be granted coaching access to ${team}.`:confirm.kind==="decline"?`Decline the request from ${confirm.name}?`:`${confirm.name} will lose coaching access to ${team}.`} confirmLabel={confirm.kind==="approve"?"Approve Request":confirm.kind==="decline"?"Decline Request":"Remove Staff Member"} destructive={confirm.kind!=="approve"} busy={busy} onConfirm={act} onCancel={()=>setConfirm(null)}/>}</>}
 <ActionButton label="Refresh" variant="neutral" onPress={()=>{if(!busy)setReload(n=>n+1);}}/>
 <ActionButton label="Return to Team Dashboard" variant="neutral" onPress={()=>router.replace({pathname:"/permanent-team-dashboard",params:{teamId}})}/>
 </ScrollView>;
}

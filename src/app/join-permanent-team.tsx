import { useCallback, useRef, useState } from "react";
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, ScrollView, Text, TextInput, View, StyleSheet } from "react-native";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";
import ActionButton from "../components/ActionButton";
type Role = "manager" | "assistant_manager";
const roleName = (role: string) => role === "manager" ? "Manager" : "Assistant Manager";
const message = (e: unknown) => e && typeof e === "object" && "message" in e ? String(e.message) : "Something went wrong. Please retry.";
const styles = StyleSheet.create({container:{width:"100%",maxWidth:600,alignSelf:"center",padding:24,paddingBottom:48,gap:16},card:{borderWidth:1,borderRadius:14,padding:18,gap:12},heading:{fontSize:24,fontWeight:"bold"},title:{fontSize:18,fontWeight:"bold"},input:{borderWidth:1,borderRadius:10,padding:14,fontSize:22,letterSpacing:3}});
type Request = {request_id:string;team_name:string;age_group:string;season:string;requested_role:Role;status:string};
export default function JoinPermanentTeam(){
 const {session,isLoading,isPasswordRecovery}=useAuth();
 if(isLoading) return <ActivityIndicator/>;
 if(!session) return <Redirect href="/sign-in"/>;
 if(isPasswordRecovery) return <Redirect href="/reset-password"/>;
 return <JoinForm key={session.user.id}/>;
}
function JoinForm(){
 const router=useRouter(); const {theme}=useAppTheme();
 const [code,setCode]=useState(""); const [role,setRole]=useState<Role>("assistant_manager");
 const [rows,setRows]=useState<Request[]>([]); const [loading,setLoading]=useState(true);
 const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [busy,setBusy]=useState(false); const [reload,setReload]=useState(0); const lock=useRef(false);
 useFocusEffect(useCallback(()=>{let active=true;setLoading(true);setRows([]);setError("");
 async function load(){try{const {data,error}=await supabase.rpc("get_my_team_staff_requests");if(error)throw error;if(active)setRows((data??[]) as Request[]);}catch(e){if(active)setError(message(e));}finally{if(active)setLoading(false);}}
 void load();return()=>{active=false;};},[reload]));
 async function submit(){if(lock.current)return;if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code)){setError("Enter a valid eight-character joining code.");return;}lock.current=true;setBusy(true);setError("");setNotice("");try{const {error}=await supabase.rpc("request_team_staff_membership",{p_joining_code:code,p_requested_role:role});if(error)throw error;setCode("");setNotice("Request submitted. A team manager must approve it.");setReload(n=>n+1);}catch(e){setError(message(e));}finally{lock.current=false;setBusy(false);}}
 const card=[styles.card,{backgroundColor:theme.surface,borderColor:theme.border}];
 return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
 <Text style={[styles.heading,{color:theme.primary}]}>Join a Team</Text>
 <View style={card}><Text style={{color:theme.text}}>Enter the joining code provided by your team manager.</Text>
 <TextInput accessibilityLabel="Team joining code" value={code} onChangeText={v=>setCode(v.toUpperCase().replace(/[^A-Z0-9]/g,"").slice(0,8))} autoCapitalize="characters" autoCorrect={false} editable={!busy} placeholder="Joining code" placeholderTextColor={theme.secondaryText} style={[styles.input,{color:theme.text,borderColor:theme.border}]}/>
 <Text style={{color:theme.text}}>Requested coaching role</Text>
 {(["manager","assistant_manager"] as Role[]).map(r=><ActionButton key={r} label={roleName(r)+(role===r?" ✓":"")} variant={role===r?"primary":"neutral"} onPress={()=>{if(!busy)setRole(r);}}/>)}
 <ActionButton label={busy?"Submitting...":"Submit Joining Request"} variant="primary" onPress={submit}/>
 <Text style={{color:theme.secondaryText}}>Approval is required before you can access the team.</Text></View>
 {!!notice&&<Text style={{color:theme.primary}}>{notice}</Text>}{!!error&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{error}</Text>}
 <Text style={[styles.title,{color:theme.text}]}>My Joining Requests</Text>
 {loading?<ActivityIndicator color={theme.primary}/>:rows.length===0?<Text style={{color:theme.secondaryText}}>No requests to display.</Text>:rows.map(r=><View key={r.request_id} style={card}><Text style={[styles.title,{color:theme.text}]}>{r.team_name}</Text><Text style={{color:theme.secondaryText}}>{r.age_group} · {r.season}</Text><Text style={{color:theme.text}}>{roleName(r.requested_role)} · {r.status==="rejected"?"Declined":r.status.charAt(0).toUpperCase()+r.status.slice(1)}</Text></View>)}
 <ActionButton label="Refresh Requests" variant="neutral" onPress={()=>{if(!busy)setReload(n=>n+1);}}/>
 <ActionButton label="View My Teams" variant="primary" onPress={()=>router.replace("/my-teams")}/>
 </ScrollView>;
}

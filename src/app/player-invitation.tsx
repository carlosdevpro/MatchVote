import { useLocalSearchParams, useRouter, Redirect } from "expo-router";
import { useRef, useState } from "react";
import { ScrollView, Text, TextInput, ActivityIndicator, View } from "react-native";
import AuthScreen from "../components/AuthScreen";
import ActionButton from "../components/ActionButton";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { supabase } from "../lib/supabase";
import { requestInvitationCode, verifyInvitationCode } from "../lib/playerInvitations";
import { birthDateOptions, formatBirthDate, capitalisePlayerName } from "../lib/playerRegistrationFormatting";

type Kind = "team" | "player";
type Choice = { player_id: string; first_name: string; last_name: string; registration_number: string; details_match?: boolean };
type Details = { team_name: string; first_name: string; last_name: string; relationship: string; season: string };
export default function PlayerInvitation() {
  const { token, type } = useLocalSearchParams<{token:string;type:string}>();
  const { session, user, isLoading, isPasswordRecovery } = useAuth();
  const { theme } = useAppTheme();
  if (isLoading) return <ActivityIndicator color={theme.primary}/>;
  if (isPasswordRecovery) return <Redirect href="/reset-password"/>;
  if (typeof token !== "string" || !/^[0-9a-f]{64}$/.test(token) || (type !== "team" && type !== "player")) return <Text style={{color:theme.text,padding:24}}>Invitation unavailable.</Text>;
  if (!session || !user) return <AuthScreen mode="sign-in" onSignedIn={()=>{}}/>;
  return <InvitationFlow key={`${user.id}:${type}:${token}`} token={token} kind={type}/>;
}
function InvitationFlow({token,kind}:{token:string;kind:Kind}) {
  const {theme}=useAppTheme(); const {signOut}=useAuth(); const router=useRouter();
  const [busy,setBusy]=useState(false); const lock=useRef(false);
  const [error,setError]=useState(""); const [notice,setNotice]=useState("");
  const [challenge,setChallenge]=useState<{id:string;value:string}|null>(null);
  const [code,setCode]=useState(""); const [verified,setVerified]=useState(false);
  const [choices,setChoices]=useState<Choice[]>([]); const [details,setDetails]=useState<Details|null>(null);
  const [selection,setSelection]=useState(""); const [first,setFirst]=useState(""); const [last,setLast]=useState(""); const [dob,setDob]=useState(""); const [year,setYear]=useState(""); const [done,setDone]=useState(false);
  const dates=birthDateOptions(dob);
  async function run(fn:()=>Promise<void>) { if(lock.current)return; lock.current=true;setBusy(true);setError("");setNotice("");try{await fn();}catch(e){setError(typeof e==="object"&&e!==null&&"message" in e?String(e.message):"Unable to complete this action.");}finally{lock.current=false;setBusy(false);} }
  async function request(){setChallenge(null);setCode("");const r=await requestInvitationCode(token,kind);if(!r.success||!r.verification_id||!r.challenge)throw new Error(r.error||"Unable to send verification code.");setChallenge({id:r.verification_id,value:r.challenge});setNotice("Check your email for the six-digit verification code.");}
  async function verify(){if(!challenge||!/^\d{6}$/.test(code))return;const r=await verifyInvitationCode(token,kind,challenge.id,challenge.value,code);if(!r.success||!r.verified)throw new Error(r.error||"Verification unsuccessful.");setCode("");const c=await supabase.rpc(kind==="team"?"get_team_invitation_player_choices":"get_development_invitation_choices",{p_token:token});if(c.error)throw c.error;setChoices((c.data??[]) as Choice[]);if(kind==="player"){const d=await supabase.rpc("get_verified_player_invitation_details",{p_token:token});if(d.error)throw d.error;if(!d.data?.[0])throw new Error("Invitation unavailable.");setDetails(d.data[0] as Details);}setVerified(true);}
  async function submit(){if(!selection)return;let result;if(kind==="player"){result=selection==="new"?await supabase.rpc("accept_development_player_invitation",{p_token:token}):await supabase.rpc("reconcile_development_player_invitation",{p_token:token,p_permanent_player_id:selection});}else{const iso=dates.length===1?dates[0]:year;if(selection==="new"&&(!first.trim()||!last.trim()||!dates.includes(iso)))throw new Error("Enter both names and a valid full birth date.");result=await supabase.rpc("submit_team_invitation_registration",{p_token:token,p_existing_player_id:selection==="new"?null:selection,p_first_name:selection==="new"?first.trim():null,p_last_name:selection==="new"?last.trim():null,p_date_of_birth:selection==="new"?iso:null});}if(result.error)throw result.error;setDone(true);setChoices([]);setDetails(null);setChallenge(null);}
  const input=(label:string,value:string,change:(v:string)=>void,max:number,numeric=false)=><TextInput accessibilityLabel={label} placeholder={label} placeholderTextColor={theme.secondaryText} value={value} onChangeText={change} maxLength={max} keyboardType={numeric?"number-pad":"default"} editable={!busy} style={{borderWidth:1,borderColor:theme.border,borderRadius:10,padding:12,color:theme.text,backgroundColor:theme.surface}}/>;
  return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={{width:"100%",maxWidth:600,alignSelf:"center",padding:24,gap:14}} keyboardShouldPersistTaps="handled">
    <Text style={{color:theme.primary,fontSize:42,fontWeight:"900",textAlign:"center"}}>PBA</Text>
    <Text style={{color:theme.text,fontSize:24,fontWeight:"bold"}}>Player invitation</Text>
    {done?<><Text style={{color:theme.text}}>Registration submitted. Any required approval must be completed before player account access is granted.</Text><ActionButton label="My Account" onPress={()=>router.replace("/my-account")}/></>:!verified?<>
      <Text style={{color:theme.text}}>Verify your email to continue. Development invitations are restricted to approved test accounts.</Text>
      {challenge&&input("Six-digit verification code",code,v=>setCode(v.replace(/\D/g,"")),6,true)}
      {challenge&&<ActionButton label="Verify Code" disabled={busy||code.length!==6} onPress={()=>void run(verify)}/>}
      <ActionButton label={challenge?"Request New Code":"Send Verification Code"} disabled={busy} onPress={()=>void run(request)}/>
      <ActionButton label="Use a Different Account" variant="neutral" disabled={busy} onPress={()=>void run(async()=>{await signOut();})}/>
    </>:<>
      {details&&<Text style={{color:theme.text}}>{details.first_name} {details.last_name} · {details.team_name} · {details.season}</Text>}
      <Text style={{color:theme.text}}>Choose how to register this player.</Text>
      <ActionButton label={(kind==="player"?"Register this player card":"Register New Player")+(selection==="new"?" ✓":"")} variant={selection==="new"?"primary":"neutral"} disabled={busy} onPress={()=>setSelection("new")}/>
      {choices.filter(c=>kind==="team"||c.details_match===true).map(c=><ActionButton key={c.player_id} label={`${c.first_name} ${c.last_name} · ${c.registration_number}${selection===c.player_id?" ✓":""}`} variant={selection===c.player_id?"primary":"neutral"} disabled={busy} onPress={()=>setSelection(c.player_id)}/>)}
      {kind==="team"&&selection==="new"&&<View style={{gap:10}}>{input("First name",first,v=>setFirst(capitalisePlayerName(v)),100)}{input("Last name",last,v=>setLast(capitalisePlayerName(v)),100)}{input("Date of birth (DD/MM/YYYY)",dob,v=>{setDob(formatBirthDate(v));setYear("");},10,true)}{dates.length===1&&<Text style={{color:theme.text}}>Date of birth: {dates[0].split("-").reverse().join("/")}</Text>}{dates.length>1&&dates.map(d=><ActionButton key={d} label={d.slice(0,4)+(year===d?" ✓":"")} variant={year===d?"primary":"neutral"} disabled={busy} onPress={()=>setYear(d)}/>)}</View>}
      <ActionButton label="Submit Registration" variant="success" disabled={busy||!selection} onPress={()=>void run(submit)}/>
    </>}
    {!!error&&<Text accessibilityRole="alert" style={{color:theme.danger}}>{error}</Text>}{!!notice&&<Text style={{color:theme.text}}>{notice}</Text>}{busy&&<ActivityIndicator color={theme.primary}/>}
  </ScrollView>;
}

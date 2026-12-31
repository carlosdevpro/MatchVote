import { useState } from "react";
import { ScrollView, Text, TextInput, View, Pressable } from "react-native";
import { Redirect, Stack } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { useAppTheme } from "../hooks/useAppTheme";
import ActionButton from "../components/ActionButton";
import { capitaliseWords, formatDateInput } from "../lib/formatting";
import { supabase } from "../lib/supabase";

type Application = { submission_id: string; first_name: string; last_name: string; status: string };
const relationships = ["mother", "father", "legal_guardian", "foster_carer", "step_parent", "grandparent", "other"];
const relationshipLabels: Record<string, string> = {
  mother: "Mother", father: "Father", legal_guardian: "Legal Guardian",
  foster_carer: "Foster Carer", step_parent: "Step-parent", grandparent: "Grandparent", other: "Other",
};
const nameFields = new Set(["first_name", "last_name", "guardian_first_name", "guardian_last_name"]);
function toIsoDate(value: string): string | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  const date = new Date(`${iso}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : null;
}
export default function RegistrationScreen() {
  const { session, isLoading } = useAuth();
  const { theme } = useAppTheme();
  const [mode, setMode] = useState("");
  const [fields, setFields] = useState<Record<string,string>>({});
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [submission, setSubmission] = useState("");
  const [accountDobRequired, setAccountDobRequired] = useState(false);
  const [accountDob, setAccountDob] = useState("");
  const [accountDobConfirm, setAccountDobConfirm] = useState("");
  async function chooseMode(value: string) {
    if (busy) return;
    setMode(value); setFields({}); setConsent(false); setSubmission(""); setMessage("");
    setAccountDobRequired(false); setAccountDob(""); setAccountDobConfirm("");
    if (value === "self") return;
    setBusy(true);
    try {
      const {data,error} = await supabase.from("profiles").select("date_of_birth").eq("id",session?.user.id ?? "").single();
      if (error) throw error;
      if (!data.date_of_birth) setAccountDobRequired(true);
    } catch { setMessage("Account details could not be checked. You can retry when submitting."); }
    finally { setBusy(false); }
  }
  async function saveAccountDob() {
    if (busy) return;
    const date = toIsoDate(accountDob), confirm = toIsoDate(accountDobConfirm);
    if (!date || date !== confirm || new Date(date+"T00:00:00") > cutoff) { setMessage("Enter and confirm your own valid date of birth. You must be at least 18 to register a child."); return; }
    setBusy(true); setMessage("");
    try {
      const {data,error} = await supabase.rpc("pba_set_account_date_of_birth", {p_date_of_birth:date,p_confirm_date_of_birth:confirm});
      if (error || !data?.accepted) { setMessage(data?.code === "date_of_birth_locked" ? "Your account date of birth is already recorded. Contact PBA to correct it." : "Unable to save your account date of birth."); return; }
      setAccountDobRequired(false); setAccountDob(""); setAccountDobConfirm("");
    } catch { setMessage("Unable to save your account date of birth."); } finally { setBusy(false); }
  }
  const dob = toIsoDate(fields.date_of_birth || "");
  const cutoff = new Date(); cutoff.setHours(0,0,0,0); cutoff.setFullYear(cutoff.getFullYear()-18);
  const junior = mode === "self" && dob !== null && new Date(dob+"T00:00:00") > cutoff;
  function field(key: string, label: string) { return <View key={key} style={{gap:5}}><Text style={{color:theme.text}}>{label}</Text><TextInput accessibilityLabel={label} value={fields[key] || ""} onChangeText={value=>setFields(old=>({...old,[key]:nameFields.has(key)?capitaliseWords(value):value}))} autoCapitalize={key.includes("email")?"none":nameFields.has(key)?"words":"sentences"} autoCorrect={!nameFields.has(key) && !key.includes("email")} style={{borderWidth:1,borderColor:theme.border,borderRadius:8,padding:12,color:theme.text,backgroundColor:theme.surface}} /></View>; }
  function dateField(key: string, label: string) {
    return <View style={{gap:5}}><Text style={{color:theme.text}}>{label}</Text><TextInput accessibilityLabel={label} value={fields[key] || ""} onChangeText={value=>setFields(old=>({...old,[key]:formatDateInput(value)}))} placeholder="DD/MM/YYYY" placeholderTextColor={theme.placeholder} maxLength={10} autoCorrect={false} style={{borderWidth:1,borderColor:theme.border,borderRadius:8,padding:12,color:theme.text,backgroundColor:theme.surface}} /></View>;
  }
  function choices(key:string, values:string[]) { return values.map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:fields[key]===value}} onPress={()=>setFields(old=>({...old,[key]:value}))} style={{padding:10,borderWidth:1,borderColor:theme.border,borderRadius:8}}><Text style={{color:theme.text}}>{fields[key]===value?"● ":"○ "}{relationshipLabels[value] ?? value}</Text></Pressable>); }
  async function load() { setMode("applications"); setBusy(true); setMessage(""); try { const {data,error}=await supabase.rpc("get_my_pba_registration_submissions"); if(error) throw error; setApplications(Array.isArray(data)?data:[]); } catch {setMessage("Unable to load applications.");} finally {setBusy(false);} }
  async function submit() { if(busy || !consent || accountDobRequired) return; const confirmedDob = toIsoDate(fields.confirm_date_of_birth || ""); if (!dob || !confirmedDob || dob !== confirmedDob) { setMessage("Enter a valid date of birth in DD/MM/YYYY format and confirm the same date."); return; } setBusy(true); setMessage(""); try { const {data,error}=await supabase.functions.invoke("pba-register-player",{body:{...fields,date_of_birth:dob,confirm_date_of_birth:confirmedDob,relationship:mode,consent_confirmed:consent}}); if(error || !data?.accepted) {
      let code = data?.code;
      if (error && error.context instanceof Response) { try { code = (await error.context.json()).code; } catch { /* response unavailable */ } }
      if (code === "account_date_of_birth_required" && mode !== "self") setAccountDobRequired(true);
      const messages: Record<string,string> = {registration_paused:"Registration is paused during development. Your account details are saved separately.",account_date_of_birth_required:"Confirm your own date of birth to continue.",adult_applicant_required:"You must be at least 18 to register a child.",registration_limit_reached:"Registration attempt limit reached. Try again later.",invalid_relationship_detail:"Select your relationship to the player.",adult_self_registration_required:"Adult players must register themselves."};
      setMessage(messages[code] ?? "Registration could not be submitted. Check your details or try again later."); return;
    } setSubmission(data.submission_id); setMessage("Application received. No permanent player number has been issued."); } catch {setMessage("Registration unavailable.");} finally {setBusy(false);} }
  async function invite() {if(busy) return; setBusy(true); try {const {data,error}=await supabase.functions.invoke("pba-guardian-invitations",{body:{submission_id:submission}}); setMessage(!error && data?.success?"Development invitation sent.":"Invitation unavailable. Please try again later.");} catch {setMessage("Invitation unavailable.");} finally {setBusy(false);} }
  if(isLoading) return null;
  if(!session) return <Redirect href="/" />;
  return <ScrollView style={{backgroundColor:theme.background}} contentContainerStyle={{width:"100%",maxWidth:500,alignSelf:"center",padding:24,gap:14}}>
    <Stack.Screen options={{title:"Register a Player"}} />
    <Text style={{fontSize:26,fontWeight:"bold",color:theme.text}}>Register a Player</Text>
    <Text style={{color:theme.secondaryText}}>Development preview. Registration submissions remain restricted.</Text>
    {!mode ? <>{[["self","Myself"],["parent","My Child"],["guardian","A Child in My Care"]].map(([value,label])=><ActionButton key={value} label={label} variant="primary" onPress={()=>void chooseMode(value)}/>)}<ActionButton label="My Registration Applications" variant="neutral" onPress={()=>void load()}/></> : <>
    <ActionButton label="Back to registration options" variant="neutral" onPress={()=>{if(!busy){setMode("");setMessage("");}}}/>
    {mode==="applications" ? <>{applications.map(a=><View key={a.submission_id} style={{padding:14,borderWidth:1,borderColor:theme.border,borderRadius:10}}><Text style={{color:theme.text}}>{a.first_name} {a.last_name}</Text><Text style={{color:theme.secondaryText}}>{capitaliseWords(a.status.replace(/_/g," "))}</Text></View>)}{!busy && !applications.length && <Text style={{color:theme.text}}>No applications to display.</Text>}</> : accountDobRequired ? <>
    <Text style={{fontSize:20,fontWeight:"bold",color:theme.text}}>Confirm your own date of birth</Text>
    <Text style={{color:theme.secondaryText}}>This is for your parent or guardian account only. It does not register you as a player. Your date of birth cannot be changed without contacting PBA.</Text>
    {[{label:"Your date of birth",value:accountDob,set:setAccountDob},{label:"Confirm your date of birth",value:accountDobConfirm,set:setAccountDobConfirm}].map(item=><View key={item.label} style={{gap:5}}><Text style={{color:theme.text}}>{item.label}</Text><TextInput accessibilityLabel={item.label} value={item.value} onChangeText={value=>item.set(formatDateInput(value))} placeholder="DD/MM/YYYY" placeholderTextColor={theme.placeholder} maxLength={10} autoCorrect={false} style={{borderWidth:1,borderColor:theme.border,borderRadius:8,padding:12,color:theme.text,backgroundColor:theme.surface}} /></View>)}
    <ActionButton label={busy?"Please wait…":"Confirm and continue"} variant="primary" onPress={()=>void saveAccountDob()}/>
    </> : submission ? <>{junior && <ActionButton label="Send guardian invitation" variant="primary" onPress={()=>void invite()}/>}</> : <>
    {field("first_name","Player first name")}{field("last_name","Player last name")}{dateField("date_of_birth","Player date of birth")}{dateField("confirm_date_of_birth","Confirm date of birth")}
    {mode!=="self" && <><Text style={{color:theme.text}}>Your relationship to the player</Text>{choices("relationship_detail",mode==="parent"?relationships.slice(0,2):relationships.slice(2))}{fields.relationship_detail==="other" && field("relationship_other","Describe relationship")}</>}
    {junior && <><Text style={{color:theme.text,fontWeight:"bold"}}>Nominated parent or guardian</Text>{field("guardian_first_name","Guardian first name")}{field("guardian_last_name","Guardian last name")}{field("guardian_email","Guardian email")}{choices("guardian_relationship",relationships)}{fields.guardian_relationship==="other" && field("guardian_relationship_other","Describe relationship")}</>}
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:consent}} onPress={()=>setConsent(!consent)}><Text style={{color:theme.text}}>{consent?"☑":"☐"} I confirm these details are accurate and consent to PBA reviewing this registration.</Text></Pressable>
    <ActionButton label={busy?"Please wait…":"Submit registration"} variant="primary" onPress={()=>void submit()}/></>}
    </>}{!!message && <Text accessibilityRole="alert" style={{color:theme.text}}>{message}</Text>}
  </ScrollView>;
}

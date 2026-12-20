import { useState } from "react";
import { Text, View } from "react-native";
import ActionButton from "./ActionButton";
import VenueFields, { emptyVenue } from "./VenueFields";
import { useClubs } from "../context/ClubContext";
import { useAppTheme } from "../hooks/useAppTheme";
import type { CreateVenueInput, Venue } from "../types";
export default function ClubVenues({clubId}:{clubId:string}) {
  const {activeClubVenues,addVenue,editVenue,archiveVenue}=useClubs();
  const {theme}=useAppTheme(clubId);
  const [draft,setDraft]=useState<CreateVenueInput|null>(null);
  const [editing,setEditing]=useState<string|null>(null);
  const [confirm,setConfirm]=useState<string|null>(null);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  function start(venue?:Venue) {setEditing(venue?.id??null);setDraft(venue?{name:venue.name,address:venue.address,postcode:venue.postcode,pitchInformation:venue.pitchInformation,accessInstructions:venue.accessInstructions}:emptyVenue());setConfirm(null);setError("");setMessage("");}
  function save(){if(!draft)return;try{if(editing)editVenue(editing,draft);else addVenue(draft);setDraft(null);setEditing(null);setError("");setMessage("Venue saved.");}catch(e){setError(e instanceof Error?e.message:"Unable to save venue.");}}
  function retire(id:string){try{archiveVenue(id);setConfirm(null);setError("");setMessage("Venue archived. Team defaults using this venue have been cleared.");}catch(e){setError(e instanceof Error?e.message:"Unable to archive venue.");}}
  return <View style={{backgroundColor:theme.surface,borderColor:theme.border,borderWidth:1,borderRadius:12,padding:16,marginBottom:16,gap:12}}>
    <Text style={{color:theme.text,fontSize:20,fontWeight:"bold"}}>Club Venues</Text>
    <Text style={{color:theme.secondaryText}}>Shared home grounds for your club's teams.</Text>
    {!activeClubVenues.length&&<Text style={{color:theme.secondaryText}}>No saved venues yet.</Text>}
    {activeClubVenues.map(v=><View key={v.id} style={{borderColor:theme.border,borderWidth:1,borderRadius:8,padding:12,gap:8}}>
      <Text style={{color:theme.text,fontWeight:"bold"}}>{v.name}</Text>
      <Text style={{color:theme.secondaryText}}>{v.address}{"\n"}{v.postcode}{"\n"}{v.pitchInformation}{"\n"}{v.accessInstructions}</Text>
      <ActionButton label="Edit Venue" variant="neutral" clubId={clubId} disabled={draft!==null} onPress={()=>start(v)} />
      <ActionButton label="Archive Venue" variant="danger" clubId={clubId} disabled={draft!==null} onPress={()=>{setConfirm(v.id);setError("");setMessage("");}} />
      {confirm===v.id&&<View><Text style={{color:theme.text}}>Archive this venue? Existing fixtures retain their addresses. Affected teams must choose a new default.</Text><ActionButton label="Confirm Archive" variant="danger" onPress={()=>retire(v.id)} clubId={clubId}/><ActionButton label="Cancel" variant="neutral" onPress={()=>setConfirm(null)} clubId={clubId}/></View>}
    </View>)}
    {draft?<View><Text style={{color:theme.text,fontWeight:"bold"}}>{editing?"Edit Venue":"New Venue"}</Text><VenueFields value={draft} onChange={setDraft} clubId={clubId}/><ActionButton label="Save Venue" onPress={save} clubId={clubId}/><ActionButton label="Cancel" variant="neutral" onPress={()=>{setDraft(null);setEditing(null);setError("");}} clubId={clubId}/></View>:<ActionButton label="+ Add Home Venue" onPress={()=>start()} clubId={clubId}/>}
    {!!error&&<Text style={{color:theme.danger}}>{error}</Text>}{!!message&&<Text style={{color:theme.success}}>{message}</Text>}
  </View>;
}

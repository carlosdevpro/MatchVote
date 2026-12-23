import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { Text, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
export default function OutstandingTasks({teamId}:{teamId?:string}) {
 const {session,isLoading,isPasswordRecovery}=useAuth();
 if(!session||isLoading||isPasswordRecovery)return null;
 return <Counter key={`${session.user.id}:${teamId??"all"}`} userId={session.user.id} teamId={teamId}/>;
}
function Counter({userId,teamId}:{userId:string;teamId?:string}) {
 const [count,setCount]=useState<number|null>(null);
 useFocusEffect(useCallback(()=>{
  let active=true;let running=false;
  async function refresh(){
   if(running)return;running=true;
   try{
    let query=supabase.from("team_staff").select("team_id").eq("user_id",userId).eq("role","manager").eq("status","active");
    if(teamId)query=query.eq("team_id",teamId);
    const {data,error}=await query;if(error)throw error;
    let total=0;
    for(const membership of data??[]){
     const {data:team,error:teamError}=await supabase.from("teams").select("id").eq("id",membership.team_id).eq("status","active").maybeSingle();
     if(teamError)throw teamError;if(!team)continue;
     const {count:pending,error:requestError}=await supabase.rpc("get_team_staff_requests",{p_team_id:membership.team_id},{count:"exact",head:true});
     if(requestError)throw requestError;if(pending===null)throw new Error("Count unavailable");total+=pending;
    }
    if(active)setCount(total);
   }catch{if(active)setCount(null);}finally{running=false;}
  }
  setCount(null);void refresh();const timer=setInterval(refresh,15000);
  return()=>{active=false;clearInterval(timer);};
 },[userId,teamId]));
 if(!count)return null;
 return <View accessibilityLabel={`${count} outstanding coaching staff requests`} style={{flexDirection:"row",alignItems:"center",justifyContent:"flex-end",gap:8}}><Text style={{color:"#DC2626",fontWeight:"600",fontSize:13}}>{count===1?"1 outstanding request":`${count} outstanding requests`}</Text><View style={{backgroundColor:"#DC2626",borderRadius:12,minWidth:22,paddingHorizontal:5,paddingVertical:3,alignItems:"center"}}><Text style={{color:"#FFFFFF",fontWeight:"bold",fontSize:12}}>{count>99?"99+":count}</Text></View></View>;
}

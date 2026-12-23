import { Feather } from "@expo/vector-icons";
import { useCallback, useState } from "react";
import { useFocusEffect, useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { supabase } from "../lib/supabase";
import { useAppTheme } from "../hooks/useAppTheme";
export default function NotificationBell(){
 const {session,isLoading,isPasswordRecovery}=useAuth();
 if(!session||isLoading||isPasswordRecovery)return null;
 return <Bell key={session.user.id} userId={session.user.id}/>;
}
function Bell({userId}:{userId:string}){
 const router=useRouter();const {theme}=useAppTheme();const [count,setCount]=useState<number|null>(null);
 useFocusEffect(useCallback(()=>{let active=true;let running=false;
 async function refresh(){if(running)return;running=true;try{const {count,error}=await supabase.from("notifications").select("id",{count:"exact",head:true}).eq("recipient_user_id",userId).is("read_at",null);if(active)setCount(error?null:count);}catch{if(active)setCount(null);}finally{running=false;}}
 void refresh();const timer=setInterval(refresh,15000);return()=>{active=false;clearInterval(timer);};},[userId]));
 return <Pressable accessibilityRole="button" accessibilityLabel={`Notifications${count===null?"":`, ${count} unread`}`} onPress={()=>router.push("/notification-centre")} style={{padding:8,marginRight:8}}><Feather name="bell" size={26} color={theme.text} />{count!==null&&count>0&&<View style={{position:"absolute",right:0,top:0,backgroundColor:"#DC2626",borderRadius:12,minWidth:19,paddingHorizontal:4,alignItems:"center"}}><Text style={{color:"white",fontWeight:"bold",fontSize:12}}>{count>99?"99+":count}</Text></View>}</Pressable>;
}

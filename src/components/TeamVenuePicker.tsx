import {Text, View, Pressable} from "react-native";
import {useAppTheme} from "../hooks/useAppTheme";
import type {Venue} from "../types";
export default function TeamVenuePicker({venues, homeIds, defaultId, onChange, clubId}: {venues: Venue[]; homeIds: string[]; defaultId: string | null; onChange: (ids: string[], id: string | null) => void; clubId?: string}) {
  const {theme} = useAppTheme(clubId);
  return <View style={{gap:12, padding:16, marginBottom:16, borderWidth:1, borderColor:theme.border, borderRadius:12, backgroundColor:theme.surface}}>
    <Text style={{color:theme.text,fontSize:20,fontWeight:"bold"}}>Home Venues</Text>
    <Text style={{color:theme.secondaryText}}>Optional. Choose your home grounds and one default venue.</Text>
    {venues.length === 0 && <Text style={{color:theme.secondaryText}}>No saved venues. Add grounds in Club Settings or independent Team Settings.</Text>}
    {venues.map(v => {const selected=homeIds.includes(v.id); return <View key={v.id} style={{gap:8,borderBottomWidth:1,borderColor:theme.border,paddingBottom:12}}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{checked:selected}} onPress={()=>onChange(selected?homeIds.filter(id=>id!==v.id):[...homeIds,v.id], selected&&defaultId===v.id?null:defaultId)} style={{paddingVertical:8}}>
        <Text style={{color:theme.text,fontWeight:"600"}}>{selected?"☑":"☐"} {v.name}</Text>
        <Text style={{color:theme.secondaryText}}>{v.address}, {v.postcode}</Text>
      </Pressable>
      {selected && <Pressable accessibilityRole="radio" accessibilityState={{checked:defaultId===v.id}} onPress={()=>onChange(homeIds,v.id)} style={{padding:10,borderRadius:8,backgroundColor:defaultId===v.id?theme.primary:theme.surfaceSecondary}}><Text style={{color:defaultId===v.id?theme.onPrimary:theme.text}}>{defaultId===v.id?"✓ Default home venue":"Set as default"}</Text></Pressable>}
    </View>})}
    {defaultId!==null && <Pressable accessibilityRole="button" onPress={()=>onChange(homeIds,null)}><Text style={{color:theme.text,padding:8}}>Clear default venue</Text></Pressable>}
  </View>;
}

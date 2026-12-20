import { Text, TextInput, View } from "react-native";
import { useAppTheme } from "../hooks/useAppTheme";
import type { CreateVenueInput } from "../types";
export const emptyVenue = (): CreateVenueInput => ({name:"", address:"", postcode:"", pitchInformation:"", accessInstructions:""});
const fields: {key: keyof CreateVenueInput; label: string; max: number}[] = [
  {key:"name",label:"Venue name *",max:100}, {key:"address",label:"Full address *",max:300},
  {key:"postcode",label:"Postcode *",max:20}, {key:"pitchInformation",label:"Pitch information",max:500},
  {key:"accessInstructions",label:"Parking and access instructions",max:1000},
];
export default function VenueFields({value,onChange,clubId}:{value:CreateVenueInput;onChange:(value:CreateVenueInput)=>void;clubId?:string}) {
  const {theme}=useAppTheme(clubId);
  return <View style={{gap:8,marginVertical:12}}>{fields.map(({key,label,max}) => <View key={key} style={{gap:5}}>
    <Text style={{color:theme.text,fontWeight:"600"}}>{label}</Text>
    <TextInput accessibilityLabel={label} value={value[key]} onChangeText={text=>onChange({...value,[key]:key==="postcode"?text.toUpperCase():text})} maxLength={max} multiline={key==="address"||key==="accessInstructions"} style={{color:theme.text,backgroundColor:theme.background,borderColor:theme.border,borderWidth:1,borderRadius:8,padding:12,minHeight:44}} />
  </View>)}</View>;
}

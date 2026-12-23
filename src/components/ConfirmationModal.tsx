import { Modal, View, Text, StyleSheet } from "react-native";
import ActionButton from "./ActionButton";
import { useAppTheme } from "../hooks/useAppTheme";
type Props = { visible: boolean; title: string; message: string; confirmLabel: string; destructive?: boolean; busy?: boolean; onConfirm: () => void; onCancel: () => void };
export default function ConfirmationModal({visible,title,message,confirmLabel,destructive=false,busy=false,onConfirm,onCancel}:Props){
 const {theme}=useAppTheme();
 return <Modal visible={visible} transparent animationType="fade" onRequestClose={()=>{if(!busy)onCancel();}}>
 <View style={styles.overlay}><View accessibilityViewIsModal style={[styles.card,{backgroundColor:theme.surface,borderColor:theme.border}]}>
 <Text style={{fontSize:30,textAlign:"center",color:destructive?theme.danger:theme.success}}>{destructive?"!":"✓"}</Text>
 <Text accessibilityRole="header" style={{fontSize:22,fontWeight:"bold",textAlign:"center",color:theme.text}}>{title}</Text>
 <Text style={{fontSize:16,textAlign:"center",color:theme.text}}>{message}</Text>
 <ActionButton label={busy?"Saving...":confirmLabel} variant={destructive?"danger":"success"} disabled={busy} onPress={onConfirm}/>
 <ActionButton label="Cancel" variant="neutral" disabled={busy} onPress={onCancel}/>
 </View></View></Modal>;
}
const styles=StyleSheet.create({overlay:{flex:1,backgroundColor:"rgba(0,0,0,0.55)",justifyContent:"center",alignItems:"center",padding:24},card:{width:"100%",maxWidth:440,borderRadius:18,borderWidth:1,padding:24,gap:12}});

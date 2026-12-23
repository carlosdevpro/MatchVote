import type { ReactNode } from "react";
import { Modal, View, Text, Pressable, ScrollView, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { useAppTheme } from "../hooks/useAppTheme";

type Props = { visible: boolean; title: string; busy?: boolean; onCancel: () => void; children: ReactNode };
export default function FormModal({visible,title,busy=false,onCancel,children}:Props) {
  const {theme}=useAppTheme();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={()=>{if(!busy)onCancel();}}>
    <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={styles.overlay}>
      <View accessibilityViewIsModal style={[styles.card,{backgroundColor:theme.surface,borderColor:theme.border}]}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title,{color:theme.text}]}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close form" disabled={busy} onPress={onCancel} style={styles.close}><Text style={{fontSize:26,color:theme.secondaryText}}>×</Text></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          {children}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}
const styles=StyleSheet.create({overlay:{flex:1,backgroundColor:"rgba(0,0,0,0.55)",alignItems:"center",justifyContent:"center",padding:16},card:{width:"100%",maxWidth:500,maxHeight:"94%",flexShrink:1,borderWidth:1,borderRadius:18,overflow:"hidden"},header:{flexDirection:"row",alignItems:"center",paddingHorizontal:20,paddingTop:12,gap:12},title:{fontSize:22,fontWeight:"bold",flex:1},close:{minWidth:44,minHeight:44,alignItems:"center",justifyContent:"center"},content:{padding:20,gap:12}});

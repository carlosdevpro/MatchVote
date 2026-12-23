import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useAppTheme } from "../hooks/useAppTheme";

type Props = {
  title: string;
  subtitle: string;
  icon: React.ComponentProps<typeof Ionicons>["name"];
  enabled: boolean;
  onPress: () => void;
  count?: number;
};
export default function DashboardCard({title, subtitle, icon, enabled, onPress, count = 0}: Props) {
  const {theme} = useAppTheme();
  const foreground = enabled ? theme.onPrimary : theme.secondaryText;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${subtitle}${count > 0 ? `, ${count} outstanding` : ""}`} accessibilityState={{disabled: !enabled}} disabled={!enabled} onPress={onPress}
    style={({pressed}) => [styles.card, {backgroundColor: enabled ? theme.primary : theme.surfaceSecondary, borderColor: enabled ? theme.primary : theme.border}, pressed && enabled && {opacity: 0.8}]}>
    <View style={styles.top}>
      <Ionicons name={icon} size={30} color={foreground}/>
      <View style={styles.topRight}>
        {enabled && count > 0 && <View style={[styles.badge,{backgroundColor:theme.danger}]}><Text style={styles.badgeText}>{count > 99 ? "99+" : count}</Text></View>}
        <Ionicons name={enabled ? "chevron-forward" : "lock-closed-outline"} size={19} color={foreground}/>
      </View>
    </View>
    <Text style={[styles.title,{color:foreground}]}>{title}</Text>
    <Text style={[styles.subtitle,{color:foreground}]}>{subtitle}</Text>
  </Pressable>;
}
const styles=StyleSheet.create({card:{width:"48%",minHeight:132,borderWidth:1,borderRadius:14,padding:14,gap:8},top:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",marginBottom:4},topRight:{flexDirection:"row",alignItems:"center",gap:4},title:{fontSize:16,fontWeight:"700"},subtitle:{fontSize:12},badge:{borderRadius:12,minWidth:22,paddingHorizontal:5,paddingVertical:2,alignItems:"center"},badgeText:{color:"#FFFFFF",fontSize:11,fontWeight:"700"}});

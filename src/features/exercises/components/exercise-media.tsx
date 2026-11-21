import { Linking, Pressable, StyleSheet, View } from "react-native";
import { Image } from "expo-image";
import type { ExerciseMediaRecord } from "@/features/exercises/exercise-types";
import { AppText } from "@/shared/ui/app-text";
import { useAppTheme } from "@/shared/theme/theme-provider";
export function ExerciseMedia({media}:{media:(ExerciseMediaRecord&{signedUrl:string|null})[]}){
 const {colors,radius}=useAppTheme();const item=media.find(entry=>entry.signedUrl);
 if(!item?.signedUrl)return <View accessibilityLabel="No exercise media available" style={[styles.placeholder,{backgroundColor:colors.surface,borderColor:colors.border,borderRadius:radius.lg}]}><AppText style={{color:colors.mutedText,fontSize:32}}>+</AppText><AppText variant="caption">Media coming soon</AppText></View>;
 if(item.media_type==="video")return <Pressable accessibilityRole="button" accessibilityLabel={`Open demonstration video: ${item.alt_text??"exercise demonstration"}`} onPress={()=>void Linking.openURL(item.signedUrl!)} style={[styles.placeholder,{backgroundColor:colors.surface,borderRadius:radius.lg}]}><AppText style={{color:colors.primary,fontSize:36}}>Play</AppText><AppText variant="caption">Open demonstration video</AppText></Pressable>;
 return <Image accessibilityLabel={item.alt_text??"Exercise demonstration"} source={{uri:item.signedUrl}} contentFit="cover" transition={150} style={[styles.image,{borderRadius:radius.lg}]}/>;
}
const styles=StyleSheet.create({placeholder:{minHeight:210,width:"100%",alignItems:"center",justifyContent:"center",gap:8,borderWidth:1},image:{width:"100%",height:240}});

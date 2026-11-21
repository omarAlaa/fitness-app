import { Stack } from "expo-router";
export default function AppRouteLayout(){return <Stack screenOptions={{headerShown:false}}><Stack.Screen name="exercises" options={{headerShown:true,title:"Exercise Library"}}/><Stack.Screen name="exercises/[id]" options={{headerShown:true,title:"Exercise Details"}}/></Stack>;}

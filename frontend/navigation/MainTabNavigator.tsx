import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import NetworkingDashboard from "@/screens/NetworkingDashboard";
import ConnectionsScreen from "@/screens/ConnectionsScreen";
import ScannerScreen from "@/screens/ScannerScreen";
import ChatScreen from "@/screens/ChatScreen";
import MyProfileScreen from "@/screens/MyProfileScreen";
import AnimatedBottomNav from "@/components/AnimatedBottomNav";

const Tab = createBottomTabNavigator();

export default function MainTabNavigator() {
    return (
        <Tab.Navigator
            tabBar={(props) => <AnimatedBottomNav {...props} />}
            screenOptions={{
                headerShown: false,
            }}
        >
            <Tab.Screen name="Dashboard" component={NetworkingDashboard} />
            <Tab.Screen name="Connections" component={ConnectionsScreen} />
            <Tab.Screen name="Scanner" component={ScannerScreen} />
            <Tab.Screen name="Chat" component={ChatScreen} />
            <Tab.Screen name="MyProfile" component={MyProfileScreen} />
        </Tab.Navigator>
    );
}

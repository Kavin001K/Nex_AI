import React, { useState, useEffect, useMemo } from "react";
import {
  StyleSheet,
  View,
  TextInput,
  ScrollView,
  Pressable,
  Image,
  Dimensions,
  Platform,
} from "react-native";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  MoreVertical,
  MessageSquare,
  UserPlus,
  ArrowLeft,
  Filter,
  Star,
  ArrowUpDown,
  X,
  Check
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");

interface ConnectionsScreenProps {
  navigation: NativeStackNavigationProp<any>;
}

export default function ConnectionsScreen({ navigation }: ConnectionsScreenProps) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<'all' | 'favorites'>('all');

  // --- 1. FETCH ACCEPTED CONNECTIONS ---
  const { data: connections = [], isLoading } = useQuery({
    queryKey: ['connections', user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from('connections')
        .select(`
                  id, relationship_strength, is_favorite, created_at, status,
                  profile:connected_user_id (id, full_name, avatar_url, job_title, company_name)
              `)
        .eq('user_id', user.id)
        // If your DB uses status, uncomment next line. For now, assume all in table are connections unless marked otherwise.
        // .eq('status', 'accepted') 
        .order('created_at', { ascending: false });

      if (error) console.error("Error fetching connections:", error);

      return (data || []).map((item: any) => ({
        id: item.id,
        userId: item.profile?.id,
        name: item.profile?.full_name || 'Nex User',
        role: item.profile?.job_title,
        company: item.profile?.company_name,
        avatar: item.profile?.avatar_url,
        isFavorite: item.is_favorite,
        strength: item.relationship_strength,
        status: item.status
      })).filter((c: any) => c.status !== 'pending'); // Client-side filter if needed
    },
    enabled: !!user
  });

  // --- 2. FETCH PENDING REQUESTS ---
  // Assuming requests are rows where connected_user_id = ME and status = 'pending'
  const { data: connectionRequests = [], refetch: refetchRequests } = useQuery({
    queryKey: ['connection-requests', user?.id],
    queryFn: async () => {
      if (!user) return [];
      // Queries connections where I am the TARGET
      const { data } = await supabase
        .from('connections')
        .select(`
                  id, created_at,
                  profile:user_id (id, full_name, avatar_url)
              `)
        .eq('connected_user_id', user.id)
        .eq('status', 'pending');

      return (data || []).map((item: any) => ({
        id: item.id,
        name: item.profile?.full_name || 'Nex User',
        avatar: item.profile?.avatar_url,
        requesterId: item.profile?.id
      }));
    },
    enabled: !!user
  });

  // --- 3. FETCH SUGGESTIONS (Real logic) ---
  const { data: suggestions = [] } = useQuery({
    queryKey: ['suggestions', user?.id],
    queryFn: async () => {
      if (!user) return [];
      // Simple logic: profiles excluding me and my existing connections
      const connectedIds = connections.map((c: any) => c.userId);
      const { data } = await supabase
        .from('profiles')
        .select('id, full_name, avatar_url, job_title')
        .neq('id', user.id)
        .not('id', 'in', `(${connectedIds.length ? connectedIds.join(',') : '00000000-0000-0000-0000-000000000000'})`)
        .limit(5);

      return data || [];
    },
    enabled: !!user && connections.length >= 0
  });

  // --- ACTIONS ---
  const handleRequest = async (id: string, action: 'accept' | 'ignore') => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (action === 'accept') {
      await supabase.from('connections').update({ status: 'accepted' }).eq('id', id);
      // Sync flip side if needed (depending on DB logic)
    } else {
      await supabase.from('connections').delete().eq('id', id);
    }
    refetchRequests();
    queryClient.invalidateQueries({ queryKey: ['connections'] });
  };

  const toggleFavorite = async (connId: string, currentStatus: boolean) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    queryClient.setQueryData(['connections', user?.id], (old: any[]) =>
      old.map(c => c.id === connId ? { ...c, isFavorite: !currentStatus } : c)
    );
    await supabase.from('connections').update({ is_favorite: !currentStatus }).eq('id', connId);
    queryClient.invalidateQueries({ queryKey: ['connections'] });
  };

  const filteredConnections = useMemo(() => {
    return connections.filter((c: any) => {
      const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesFilter = activeFilter === 'all' || (activeFilter === 'favorites' && c.isFavorite);
      return matchesSearch && matchesFilter;
    });
  }, [connections, searchQuery, activeFilter]);

  const renderConnectionCard = ({ item }: { item: any }) => (
    <Pressable
      style={styles.card}
      onPress={() => navigation.navigate('ConnectionDetail', { id: item.userId })}
      accessible={true}
      accessibilityLabel={`View profile of ${item.name}`}
      accessibilityRole="button"
    >
      <View style={styles.cardHeader}>
        <View style={styles.avatarContainer}>
          {item.avatar ? (
            <Image source={{ uri: item.avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.placeholderAvatar]}>
              <ThemedText style={{ fontSize: 18, color: '#FFF' }}>{item.name[0]}</ThemedText>
            </View>
          )}
          {item.strength > 70 && <View style={styles.onlineBadge} />}
        </View>
        <Pressable
          onPress={() => toggleFavorite(item.id, item.isFavorite)}
          style={{ padding: 4 }}
          accessibilityLabel={item.isFavorite ? "Remove from favorites" : "Add to favorites"}
          accessibilityRole="button"
        >
          {item.isFavorite ? <Star size={16} color="#fbbf24" fill="#fbbf24" /> : <MoreVertical size={16} color="#52525b" />}
        </Pressable>
      </View>

      <View style={styles.cardInfo}>
        <ThemedText style={styles.name} numberOfLines={1}>{item.name}</ThemedText>
        <ThemedText style={styles.role} numberOfLines={1}>{item.role || "Member"}</ThemedText>
        {item.company && <ThemedText style={styles.company} numberOfLines={1}>{item.company}</ThemedText>}
      </View>

      <Pressable
        style={styles.chatBtn}
        onPress={() => navigation.navigate('ChatRoom', { chatId: null, userId: item.userId })}
        accessibilityLabel={`Chat with ${item.name}`}
        accessibilityRole="button"
      >
        <MessageSquare size={16} color="#6366f1" />
      </Pressable>
    </Pressable>
  );

  return (
    <View style={styles.container}>
      <LinearGradient colors={["#050510", "#0a0a1a"]} style={StyleSheet.absoluteFill} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn} accessibilityLabel="Go back" accessibilityRole="button">
          <ArrowLeft size={24} color="#FFF" />
        </Pressable>
        <View style={styles.searchBar}>
          <Search size={18} color="#71717a" />
          <TextInput
            placeholder="Search connections..."
            placeholderTextColor="#71717a"
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            accessible={true}
            accessibilityLabel="Search connections"
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")} accessibilityLabel="Clear search">
              <X size={16} color="#71717a" />
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        {/* Connection Requests */}
        {connectionRequests.length > 0 && (
          <View style={styles.section} accessible={false}>
            <ThemedText style={styles.sectionTitle} accessibilityRole="header">Connection Requests ({connectionRequests.length})</ThemedText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
              {connectionRequests.map((req: any) => (
                <View key={req.id} style={styles.requestCard}>
                  <View style={styles.reqInfo}>
                    <Image source={{ uri: req.avatar || "https://github.com/shadcn.png" }} style={styles.reqAvatar} />
                    <ThemedText style={styles.reqName} numberOfLines={1}>{req.name}</ThemedText>
                  </View>
                  <View style={styles.reqActions}>
                    <Pressable
                      style={[styles.reqBtn, styles.acceptBtn]}
                      onPress={() => handleRequest(req.id, 'accept')}
                      accessibilityLabel="Accept request"
                      accessibilityRole="button"
                    >
                      <ThemedText style={styles.reqBtnText}>Accept</ThemedText>
                    </Pressable>
                    <Pressable
                      style={[styles.reqBtn, styles.ignoreBtn]}
                      onPress={() => handleRequest(req.id, 'ignore')}
                      accessibilityLabel="Ignore request"
                      accessibilityRole="button"
                    >
                      <ThemedText style={[styles.reqBtnText, { color: '#ef4444' }]}>Ignore</ThemedText>
                    </Pressable>
                  </View>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Filters */}
        <View style={styles.filterRow} accessible={false}>
          <Pressable
            style={[styles.filterChip, activeFilter === 'all' && styles.activeChip]}
            onPress={() => setActiveFilter('all')}
            accessibilityLabel="Show all connections"
            accessibilityState={{ selected: activeFilter === 'all' }}
          >
            <ThemedText style={[styles.chipText, activeFilter === 'all' && { color: '#FFF' }]}>All</ThemedText>
          </Pressable>
          <Pressable
            style={[styles.filterChip, activeFilter === 'favorites' && styles.activeChip]}
            onPress={() => setActiveFilter('favorites')}
            accessibilityLabel="Show favorites only"
            accessibilityState={{ selected: activeFilter === 'favorites' }}
          >
            <Star size={12} color={activeFilter === 'favorites' ? "#FFF" : "#a1a1aa"} style={{ marginRight: 4 }} />
            <ThemedText style={[styles.chipText, activeFilter === 'favorites' && { color: '#FFF' }]}>Favorites</ThemedText>
          </Pressable>
        </View>

        {/* Grid */}
        <View style={styles.gridContainer}>
          <FlashList
            data={filteredConnections}
            renderItem={renderConnectionCard}
            estimatedItemSize={180}
            numColumns={2}
            scrollEnabled={false}
          />
        </View>

        {/* People You May Know */}
        <View style={styles.section}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 }}>
            <ThemedText style={styles.sectionTitle}>People You May Know</ThemedText>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
            {suggestions.map((p: any) => (
              <View key={p.id} style={styles.suggestionCard}>
                <Image source={{ uri: p.avatar_url || "https://github.com/shadcn.png" }} style={styles.suggAvatar} />
                <ThemedText style={styles.suggName} numberOfLines={1}>{p.full_name || "User"}</ThemedText>
                <Pressable
                  style={styles.connectBtn}
                  // Implement connect logic here in future
                  accessibilityLabel={`Connect with ${p.full_name}`}
                  accessibilityRole="button"
                >
                  <UserPlus size={16} color="#FFF" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050510" },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
    marginTop: 8
  },
  backBtn: { marginRight: 12 },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181b',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#27272a'
  },
  searchInput: { flex: 1, color: '#FFF', marginLeft: 8, fontSize: 16 },

  section: { marginBottom: 24 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#FFF', marginLeft: 16, marginBottom: 12 },

  // Connection Requests
  requestCard: {
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 16,
    padding: 12,
    width: 160,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)'
  },
  reqInfo: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  reqAvatar: { width: 36, height: 36, borderRadius: 18, marginRight: 8 },
  reqName: { color: '#FFF', fontWeight: '600', fontSize: 14, flex: 1 },
  reqActions: { flexDirection: 'row', gap: 8 },
  reqBtn: { flex: 1, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  acceptBtn: { backgroundColor: '#6366f1' },
  ignoreBtn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: '#ef4444' },
  reqBtnText: { color: '#FFF', fontSize: 12, fontWeight: '600' },

  // Filters
  filterRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 8, marginBottom: 16 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#18181b',
    borderWidth: 1,
    borderColor: '#27272a'
  },
  activeChip: { backgroundColor: '#6366f1', borderColor: '#6366f1' },
  chipText: { color: '#a1a1aa', fontSize: 13, fontWeight: '500' },

  // Grid
  gridContainer: { minHeight: 200, paddingHorizontal: 12 },
  card: {
    backgroundColor: '#101017',
    borderRadius: 20,
    padding: 16,
    margin: 6,
    borderWidth: 1,
    borderColor: '#1f1f2e',
    alignItems: 'center',
    minHeight: 180
  },
  cardHeader: { flexDirection: 'row', w: '100%', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start' },
  avatarContainer: { position: 'relative', alignSelf: 'center' },
  avatar: { width: 64, height: 64, borderRadius: 32 },
  placeholderAvatar: { backgroundColor: '#3f3f46', alignItems: 'center', justifyContent: 'center' },
  onlineBadge: { position: 'absolute', bottom: 2, right: 2, width: 12, height: 12, borderRadius: 6, backgroundColor: '#22c55e', borderWidth: 2, borderColor: '#101017' },

  cardInfo: { alignItems: 'center', marginTop: 12, marginBottom: 16 },
  name: { color: '#FFF', fontSize: 16, fontWeight: '700', marginBottom: 4 },
  role: { color: '#a1a1aa', fontSize: 12, marginBottom: 2 },
  company: { color: '#71717a', fontSize: 11 },

  chatBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(99,102,241,0.1)',
    alignItems: 'center',
    justifyContent: 'center'
  },

  // Suggestions
  suggestionCard: {
    width: 100,
    height: 140,
    borderRadius: 16,
    backgroundColor: '#18181b',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8
  },
  suggAvatar: { width: 48, height: 48, borderRadius: 24, marginBottom: 8 },
  suggName: { color: '#e4e4e7', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  connectBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#22c55e', alignItems: 'center', justifyContent: 'center' }

});

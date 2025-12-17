import React, { useState, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    Dimensions,
    RefreshControl,
    ActivityIndicator,
    Alert,
    Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { Paths, File } from "expo-file-system";
import * as Sharing from "expo-sharing";
import * as XLSX from "xlsx";
import Animated, { FadeIn, FadeInDown, FadeInUp } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import {
    ArrowLeft,
    Calendar,
    Users,
    TrendingUp,
    DollarSign,
    UserCheck,
    Clock,
    ChevronRight,
    BarChart3,
    PieChart,
    Target,
    Ticket,
    Download,
    FileSpreadsheet,
    Share2,
    CheckCircle,
    XCircle,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { RouteProp } from "@react-navigation/native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";

const { width } = Dimensions.get("window");

interface EventAnalyticsDashboardProps {
    navigation: NativeStackNavigationProp<any>;
    route: RouteProp<any>;
}

interface Analytics {
    event_id: string;
    title: string;
    event_status: string;
    max_attendees: number | null;
    registrations: {
        confirmed: number;
        pending: number;
        cancelled: number;
        total: number;
    };
    attendance: {
        checked_in: number;
        checked_out: number;
        attendance_rate: number;
    };
    capacity: {
        max: number | null;
        current: number;
        percentage: number | null;
        is_full: boolean;
    };
    revenue: {
        total: number;
        currency: string;
        avg_per_registration: number;
    };
    registration_trend: Array<{ date: string; count: number }>;
    staff?: {
        total: number;
        volunteers: number;
        organizers: number;
        coordinators: number;
    };
}

interface OrganizerSummary {
    total_events: number;
    upcoming_events: number;
    ongoing_events: number;
    completed_events: number;
    total_registrations: number;
    total_revenue: number;
}

interface EventSummary {
    id: string;
    title: string;
    cover_image: string | null;
    start_date: string;
    end_date: string;
    status: string;
    registrations: number;
    checked_in: number;
    max_attendees: number | null;
    revenue: number;
}

interface AttendeeRecord {
    id: string;
    name: string;
    email: string;
    ticket_type: string;
    registration_date: string;
    check_in_time: string | null;
    check_out_time: string | null;
    status: string;
}

export default function EventAnalyticsDashboard({ navigation, route }: EventAnalyticsDashboardProps) {
    const insets = useSafeAreaInsets();
    const eventId = route?.params?.eventId;

    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [viewMode, setViewMode] = useState<'dashboard' | 'event'>(eventId ? 'event' : 'dashboard');

    // Dashboard data
    const [summary, setSummary] = useState<OrganizerSummary | null>(null);
    const [events, setEvents] = useState<EventSummary[]>([]);

    // Event-specific analytics
    const [analytics, setAnalytics] = useState<Analytics | null>(null);
    const [attendees, setAttendees] = useState<AttendeeRecord[]>([]);

    useFocusEffect(
        useCallback(() => {
            loadData();
        }, [eventId])
    );

    const loadData = async () => {
        setIsLoading(true);
        try {
            if (eventId) {
                await loadEventAnalytics(eventId);
                await loadEventAttendees(eventId);
            } else {
                await loadDashboard();
            }
        } finally {
            setIsLoading(false);
            setRefreshing(false);
        }
    };

    const loadDashboard = async () => {
        const { data, error } = await supabase.rpc('get_organizer_dashboard');

        if (!error && data?.success) {
            setSummary(data.summary);
            setEvents(data.events || []);
        }
    };

    const loadEventAnalytics = async (id: string) => {
        const { data, error } = await supabase.rpc('get_event_analytics', {
            p_event_id: id,
        });

        if (!error && data?.success) {
            // Fetch staff counts
            const { count: volunteerCount } = await supabase
                .from('event_roles')
                .select('*', { count: 'exact', head: true })
                .eq('event_id', id)
                .eq('role', 'volunteer');

            const { count: organizerCount } = await supabase
                .from('event_roles')
                .select('*', { count: 'exact', head: true })
                .eq('event_id', id)
                .eq('role', 'organizer');

            const { count: coordinatorCount } = await supabase
                .from('event_roles')
                .select('*', { count: 'exact', head: true })
                .eq('event_id', id)
                .eq('role', 'coordinator');

            setAnalytics({
                ...data.analytics,
                staff: {
                    total: (volunteerCount || 0) + (organizerCount || 0) + (coordinatorCount || 0),
                    volunteers: volunteerCount || 0,
                    organizers: organizerCount || 0,
                    coordinators: coordinatorCount || 0
                }
            });
        }
    };

    const loadEventAttendees = async (id: string) => {
        try {
            const { data, error } = await supabase
                .from('event_registrations')
                .select(`
                    id,
                    status,
                    ticket_type,
                    created_at,
                    check_in_time,
                    check_out_time,
                    profiles:user_id (
                        full_name,
                        email
                    )
                `)
                .eq('event_id', id)
                .order('created_at', { ascending: false });

            if (!error && data) {
                const formattedAttendees: AttendeeRecord[] = data.map((reg: any) => ({
                    id: reg.id,
                    name: reg.profiles?.full_name || 'Unknown',
                    email: reg.profiles?.email || 'No email',
                    ticket_type: reg.ticket_type || 'General',
                    registration_date: reg.created_at,
                    check_in_time: reg.check_in_time,
                    check_out_time: reg.check_out_time,
                    status: reg.status,
                }));
                setAttendees(formattedAttendees);
            }
        } catch (e) {
            console.log("Error loading attendees:", e);
        }
    };

    const triggerHaptic = async () => {
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 0,
        }).format(amount);
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'ongoing': return '#22c55e';
            case 'upcoming': return '#6366f1';
            case 'completed': return '#9ca3af';
            case 'cancelled': return '#ef4444';
            case 'confirmed': return '#22c55e';
            case 'pending': return '#f59e0b';
            default: return '#6b7280';
        }
    };

    // Generate Excel workbook with multiple sheets
    const generateExcelWorkbook = () => {
        if (!analytics) return null;

        // Create workbook
        const wb = XLSX.utils.book_new();

        // ============ SHEET 1: EVENT SUMMARY ============
        const summaryData = [
            ['NEX AI - EVENT ANALYTICS REPORT'],
            [''],
            ['EVENT INFORMATION'],
            ['Event Name', analytics.title],
            ['Status', analytics.event_status.toUpperCase()],
            ['Report Generated', new Date().toLocaleString()],
            [''],
            ['REGISTRATION SUMMARY'],
            ['Metric', 'Count'],
            ['Total Registrations', analytics.registrations.total],
            ['Confirmed', analytics.registrations.confirmed],
            ['Pending', analytics.registrations.pending],
            ['Cancelled', analytics.registrations.cancelled],
            [''],
            ['ATTENDANCE ANALYTICS'],
            ['Metric', 'Value'],
            ['Total Checked In', analytics.attendance.checked_in],
            ['Total Checked Out', analytics.attendance.checked_out],
            ['Attendance Rate', `${analytics.attendance.attendance_rate}%`],
            [''],
            ['CAPACITY OVERVIEW'],
            ['Metric', 'Value'],
            ['Maximum Capacity', analytics.capacity.max || 'Unlimited'],
            ['Current Registrations', analytics.capacity.current],
            ['Capacity Used', analytics.capacity.percentage ? `${analytics.capacity.percentage}%` : 'N/A'],
            ['Is Full', analytics.capacity.is_full ? 'Yes' : 'No'],
            [''],
            ['REVENUE SUMMARY'],
            ['Metric', 'Value'],
            ['Total Revenue', formatCurrency(analytics.revenue.total)],
            ['Average per Registration', formatCurrency(analytics.revenue.avg_per_registration)],
            [''],
        ];

        // Add staff info if available
        if (analytics.staff) {
            summaryData.push(
                ['STAFF BREAKDOWN'],
                ['Role', 'Count'],
                ['Organizers', analytics.staff.organizers],
                ['Coordinators', analytics.staff.coordinators],
                ['Volunteers', analytics.staff.volunteers],
                ['Total Staff', analytics.staff.total],
            );
        }

        const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);

        // Set column widths for summary sheet
        summarySheet['!cols'] = [
            { wch: 25 }, // Column A
            { wch: 30 }, // Column B
        ];

        XLSX.utils.book_append_sheet(wb, summarySheet, 'Event Summary');

        // ============ SHEET 2: ATTENDEES LIST ============
        const attendeeHeaders = [
            'S.No',
            'Name',
            'Email',
            'Ticket Type',
            'Registration Date',
            'Check-in Time',
            'Check-out Time',
            'Status',
            'Attendance'
        ];

        const attendeeRows = attendees.map((attendee, index) => [
            index + 1,
            attendee.name,
            attendee.email,
            attendee.ticket_type,
            formatDate(attendee.registration_date),
            attendee.check_in_time ? formatDate(attendee.check_in_time) : 'Not checked in',
            attendee.check_out_time ? formatDate(attendee.check_out_time) : 'N/A',
            attendee.status.charAt(0).toUpperCase() + attendee.status.slice(1),
            attendee.check_in_time ? '✓ Present' : '✗ Absent'
        ]);

        const attendeesData = [attendeeHeaders, ...attendeeRows];
        const attendeesSheet = XLSX.utils.aoa_to_sheet(attendeesData);

        // Set column widths for attendees sheet
        attendeesSheet['!cols'] = [
            { wch: 6 },  // S.No
            { wch: 25 }, // Name
            { wch: 30 }, // Email
            { wch: 15 }, // Ticket Type
            { wch: 22 }, // Registration Date
            { wch: 22 }, // Check-in Time
            { wch: 22 }, // Check-out Time
            { wch: 12 }, // Status
            { wch: 12 }, // Attendance
        ];

        XLSX.utils.book_append_sheet(wb, attendeesSheet, 'Attendees');

        // ============ SHEET 3: REGISTRATION TREND ============
        if (analytics.registration_trend && analytics.registration_trend.length > 0) {
            const trendHeaders = ['Date', 'Registrations', 'Cumulative'];
            let cumulative = 0;
            const trendRows = analytics.registration_trend.map(item => {
                cumulative += item.count;
                return [
                    new Date(item.date).toLocaleDateString(),
                    item.count,
                    cumulative
                ];
            });

            const trendData = [
                ['REGISTRATION TREND ANALYSIS'],
                [''],
                trendHeaders,
                ...trendRows,
                [''],
                ['TREND SUMMARY'],
                ['Total Days Tracked', analytics.registration_trend.length],
                ['Average Daily Registrations', (analytics.registrations.total / Math.max(analytics.registration_trend.length, 1)).toFixed(1)],
                ['Peak Day Registrations', Math.max(...analytics.registration_trend.map(t => t.count))],
            ];

            const trendSheet = XLSX.utils.aoa_to_sheet(trendData);
            trendSheet['!cols'] = [
                { wch: 20 },
                { wch: 15 },
                { wch: 15 },
            ];

            XLSX.utils.book_append_sheet(wb, trendSheet, 'Registration Trend');
        }

        // ============ SHEET 4: QUICK STATS ============
        const checkedIn = attendees.filter(a => a.check_in_time).length;
        const notCheckedIn = attendees.length - checkedIn;
        const confirmedCount = attendees.filter(a => a.status === 'confirmed').length;
        const pendingCount = attendees.filter(a => a.status === 'pending').length;

        const statsData = [
            ['QUICK STATISTICS'],
            [''],
            ['CHECK-IN STATUS'],
            ['Status', 'Count', 'Percentage'],
            ['Checked In', checkedIn, `${((checkedIn / Math.max(attendees.length, 1)) * 100).toFixed(1)}%`],
            ['Not Checked In', notCheckedIn, `${((notCheckedIn / Math.max(attendees.length, 1)) * 100).toFixed(1)}%`],
            [''],
            ['REGISTRATION STATUS'],
            ['Status', 'Count', 'Percentage'],
            ['Confirmed', confirmedCount, `${((confirmedCount / Math.max(attendees.length, 1)) * 100).toFixed(1)}%`],
            ['Pending', pendingCount, `${((pendingCount / Math.max(attendees.length, 1)) * 100).toFixed(1)}%`],
            [''],
            ['TICKET TYPE BREAKDOWN'],
            ['Ticket Type', 'Count'],
        ];

        // Group by ticket type
        const ticketTypes: { [key: string]: number } = {};
        attendees.forEach(a => {
            ticketTypes[a.ticket_type] = (ticketTypes[a.ticket_type] || 0) + 1;
        });

        Object.entries(ticketTypes).forEach(([type, count]) => {
            statsData.push([type, count]);
        });

        const statsSheet = XLSX.utils.aoa_to_sheet(statsData);
        statsSheet['!cols'] = [
            { wch: 20 },
            { wch: 12 },
            { wch: 15 },
        ];

        XLSX.utils.book_append_sheet(wb, statsSheet, 'Statistics');

        return wb;
    };

    // Export to Excel (.xlsx)
    const exportToExcel = async () => {
        if (!analytics) {
            Alert.alert("Error", "No analytics data available");
            return;
        }

        triggerHaptic();
        setIsExporting(true);

        try {
            const workbook = generateExcelWorkbook();
            if (!workbook) {
                throw new Error("Failed to generate workbook");
            }

            // Generate Excel file as base64
            const excelData = XLSX.write(workbook, {
                type: 'base64',
                bookType: 'xlsx',
                bookSST: false,
            });

            const fileName = `${analytics.title.replace(/[^a-z0-9]/gi, '_')}_Report_${new Date().toISOString().split('T')[0]}.xlsx`;

            // Create file using expo-file-system
            const file = new File(Paths.cache, fileName);
            await file.create();

            // Write base64 data to file
            const binaryString = atob(excelData);
            const bytes = new Uint8Array(binaryString.length);
            for (let i = 0; i < binaryString.length; i++) {
                bytes[i] = binaryString.charCodeAt(i);
            }
            await file.write(bytes);

            // Share the file
            const isAvailable = await Sharing.isAvailableAsync();
            if (isAvailable) {
                await Sharing.shareAsync(file.uri, {
                    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    dialogTitle: 'Export Event Report',
                    UTI: 'org.openxmlformats.spreadsheetml.sheet',
                });
                Alert.alert("Success", "Excel report exported successfully!");
            } else {
                Alert.alert("Success", `File saved to: ${file.uri}`);
            }
        } catch (error: any) {
            console.log("Export error:", error);
            Alert.alert("Error", "Failed to export data. Please try again.");
        } finally {
            setIsExporting(false);
        }
    };

    // Render Dashboard View
    const renderDashboard = () => (
        <>
            {/* Summary Cards */}
            <Animated.View entering={FadeInDown.delay(100)} style={styles.summaryGrid}>
                <View style={[styles.summaryCard, { backgroundColor: 'rgba(99, 102, 241, 0.15)' }]}>
                    <Calendar size={24} color="#6366f1" />
                    <ThemedText style={styles.summaryNumber}>{summary?.total_events || 0}</ThemedText>
                    <ThemedText style={styles.summaryLabel}>Total Events</ThemedText>
                </View>
                <View style={[styles.summaryCard, { backgroundColor: 'rgba(34, 197, 94, 0.15)' }]}>
                    <Users size={24} color="#22c55e" />
                    <ThemedText style={styles.summaryNumber}>{summary?.total_registrations || 0}</ThemedText>
                    <ThemedText style={styles.summaryLabel}>Registrations</ThemedText>
                </View>
                <View style={[styles.summaryCard, { backgroundColor: 'rgba(245, 158, 11, 0.15)' }]}>
                    <TrendingUp size={24} color="#f59e0b" />
                    <ThemedText style={styles.summaryNumber}>{summary?.ongoing_events || 0}</ThemedText>
                    <ThemedText style={styles.summaryLabel}>Live Now</ThemedText>
                </View>
                <View style={[styles.summaryCard, { backgroundColor: 'rgba(168, 85, 247, 0.15)' }]}>
                    <DollarSign size={24} color="#a855f7" />
                    <ThemedText style={styles.summaryNumber}>{formatCurrency(summary?.total_revenue || 0)}</ThemedText>
                    <ThemedText style={styles.summaryLabel}>Revenue</ThemedText>
                </View>
            </Animated.View>

            {/* Events List */}
            <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
                <View style={styles.sectionHeader}>
                    <ThemedText style={styles.sectionTitle}>Your Events</ThemedText>
                    <ThemedText style={styles.sectionSubtitle}>{events.length} total</ThemedText>
                </View>

                {events.map((event, index) => (
                    <Animated.View
                        key={event.id}
                        entering={FadeInDown.delay(300 + index * 50)}
                    >
                        <Pressable
                            style={styles.eventCard}
                            onPress={() => {
                                triggerHaptic();
                                navigation.push('EventAnalytics', { eventId: event.id });
                            }}
                        >
                            <View style={styles.eventCardContent}>
                                <View style={styles.eventInfo}>
                                    <View style={styles.eventTitleRow}>
                                        <ThemedText style={styles.eventTitle} numberOfLines={1}>
                                            {event.title}
                                        </ThemedText>
                                        <View style={[styles.statusBadge, { backgroundColor: getStatusColor(event.status) + '20' }]}>
                                            <View style={[styles.statusDot, { backgroundColor: getStatusColor(event.status) }]} />
                                            <ThemedText style={[styles.statusText, { color: getStatusColor(event.status) }]}>
                                                {event.status}
                                            </ThemedText>
                                        </View>
                                    </View>
                                    <View style={styles.eventStats}>
                                        <View style={styles.eventStat}>
                                            <Ticket size={14} color="#6b7280" />
                                            <ThemedText style={styles.eventStatText}>
                                                {event.registrations} / {event.max_attendees || '∞'}
                                            </ThemedText>
                                        </View>
                                        <View style={styles.eventStat}>
                                            <UserCheck size={14} color="#6b7280" />
                                            <ThemedText style={styles.eventStatText}>
                                                {event.checked_in} checked in
                                            </ThemedText>
                                        </View>
                                        {event.revenue > 0 && (
                                            <View style={styles.eventStat}>
                                                <DollarSign size={14} color="#22c55e" />
                                                <ThemedText style={[styles.eventStatText, { color: '#22c55e' }]}>
                                                    {formatCurrency(event.revenue)}
                                                </ThemedText>
                                            </View>
                                        )}
                                    </View>
                                </View>
                                <ChevronRight size={20} color="#6b7280" />
                            </View>
                        </Pressable>
                    </Animated.View>
                ))}

                {events.length === 0 && (
                    <View style={styles.emptyState}>
                        <BarChart3 size={48} color="#374151" />
                        <ThemedText style={styles.emptyTitle}>No events yet</ThemedText>
                        <ThemedText style={styles.emptyText}>
                            Create your first event to see analytics
                        </ThemedText>
                    </View>
                )}
            </Animated.View>
        </>
    );

    // Render Event Analytics View
    const renderEventAnalytics = () => {
        if (!analytics) return null;

        return (
            <>
                {/* Event Title & Status */}
                <Animated.View entering={FadeInDown.delay(100)} style={styles.eventHeader}>
                    <ThemedText style={styles.eventTitleLarge}>{analytics.title}</ThemedText>
                    <View style={[styles.statusBadgeLarge, { backgroundColor: getStatusColor(analytics.event_status) + '20' }]}>
                        <View style={[styles.statusDot, { backgroundColor: getStatusColor(analytics.event_status) }]} />
                        <ThemedText style={[styles.statusTextLarge, { color: getStatusColor(analytics.event_status) }]}>
                            {analytics.event_status}
                        </ThemedText>
                    </View>
                </Animated.View>

                {/* Key Metrics */}
                <Animated.View entering={FadeInDown.delay(150)} style={styles.metricsGrid}>
                    <View style={styles.metricCard}>
                        <LinearGradient colors={['#6366f1', '#8b5cf6']} style={styles.metricCardGradient}>
                            <Users size={28} color="#FFFFFF" />
                            <ThemedText style={styles.metricNumber}>{analytics.registrations.confirmed}</ThemedText>
                            <ThemedText style={styles.metricLabel}>Confirmed</ThemedText>
                        </LinearGradient>
                    </View>
                    <View style={styles.metricCard}>
                        <LinearGradient colors={['#22c55e', '#16a34a']} style={styles.metricCardGradient}>
                            <UserCheck size={28} color="#FFFFFF" />
                            <ThemedText style={styles.metricNumber}>{analytics.attendance.checked_in}</ThemedText>
                            <ThemedText style={styles.metricLabel}>Checked In</ThemedText>
                        </LinearGradient>
                    </View>
                    <View style={styles.metricCard}>
                        <LinearGradient colors={['#f59e0b', '#d97706']} style={styles.metricCardGradient}>
                            <Target size={28} color="#FFFFFF" />
                            <ThemedText style={styles.metricNumber}>{analytics.attendance.attendance_rate}%</ThemedText>
                            <ThemedText style={styles.metricLabel}>Attendance</ThemedText>
                        </LinearGradient>
                    </View>
                </Animated.View>

                {/* Export Section - Premium Template */}
                <Animated.View entering={FadeInDown.delay(170)} style={styles.exportSection}>
                    <LinearGradient
                        colors={['rgba(99, 102, 241, 0.15)', 'rgba(168, 85, 247, 0.1)']}
                        style={styles.exportCard}
                    >
                        <View style={styles.exportHeader}>
                            <FileSpreadsheet size={24} color="#6366f1" />
                            <View style={styles.exportHeaderText}>
                                <ThemedText style={styles.exportTitle}>Export Attendance Data</ThemedText>
                                <ThemedText style={styles.exportSubtitle}>
                                    Download Excel report with analytics
                                </ThemedText>
                            </View>
                        </View>

                        <View style={styles.exportPreview}>
                            <View style={styles.exportPreviewRow}>
                                <ThemedText style={styles.exportPreviewLabel}>Total Applied</ThemedText>
                                <ThemedText style={styles.exportPreviewValue}>
                                    {analytics.registrations.total}
                                </ThemedText>
                            </View>
                            <View style={styles.exportPreviewRow}>
                                <ThemedText style={styles.exportPreviewLabel}>Total Entered</ThemedText>
                                <ThemedText style={styles.exportPreviewValue}>
                                    {analytics.attendance.checked_in}
                                </ThemedText>
                            </View>
                            <View style={styles.exportPreviewRow}>
                                <ThemedText style={styles.exportPreviewLabel}>Attendance Rate</ThemedText>
                                <ThemedText style={[styles.exportPreviewValue, { color: '#22c55e' }]}>
                                    {analytics.attendance.attendance_rate}%
                                </ThemedText>
                            </View>
                        </View>

                        <Pressable
                            onPress={exportToExcel}
                            disabled={isExporting || attendees.length === 0}
                            style={[styles.exportButton, (isExporting || attendees.length === 0) && { opacity: 0.6 }]}
                        >
                            <LinearGradient
                                colors={['#6366f1', '#a855f7']}
                                style={styles.exportButtonGradient}
                            >
                                {isExporting ? (
                                    <ActivityIndicator size="small" color="#FFFFFF" />
                                ) : (
                                    <>
                                        <Download size={20} color="#FFFFFF" />
                                        <ThemedText style={styles.exportButtonText}>
                                            Export to Excel
                                        </ThemedText>
                                    </>
                                )}
                            </LinearGradient>
                        </Pressable>
                    </LinearGradient>
                </Animated.View>

                {/* Staff Stats */}
                {analytics.staff && (
                    <Animated.View entering={FadeInDown.delay(180)} style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Users size={20} color="#ec4899" />
                            <ThemedText style={styles.sectionTitle}>Staff Team</ThemedText>
                            <ThemedText style={styles.sectionSubtitle}>{analytics.staff.total} members</ThemedText>
                        </View>
                        <View style={styles.breakdownGrid}>
                            <View style={styles.breakdownItem}>
                                <View style={[styles.breakdownDot, { backgroundColor: '#ec4899' }]} />
                                <ThemedText style={styles.breakdownLabel}>Volunteers</ThemedText>
                                <ThemedText style={styles.breakdownValue}>{analytics.staff.volunteers}</ThemedText>
                            </View>
                            <View style={styles.breakdownItem}>
                                <View style={[styles.breakdownDot, { backgroundColor: '#22c55e' }]} />
                                <ThemedText style={styles.breakdownLabel}>Organizers</ThemedText>
                                <ThemedText style={styles.breakdownValue}>{analytics.staff.organizers}</ThemedText>
                            </View>
                            <View style={styles.breakdownItem}>
                                <View style={[styles.breakdownDot, { backgroundColor: '#f59e0b' }]} />
                                <ThemedText style={styles.breakdownLabel}>Coordinators</ThemedText>
                                <ThemedText style={styles.breakdownValue}>{analytics.staff.coordinators}</ThemedText>
                            </View>
                        </View>
                    </Animated.View>
                )}

                {/* Registration Breakdown */}
                <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <PieChart size={20} color="#6366f1" />
                        <ThemedText style={styles.sectionTitle}>Registrations</ThemedText>
                    </View>
                    <View style={styles.breakdownGrid}>
                        <View style={styles.breakdownItem}>
                            <View style={[styles.breakdownDot, { backgroundColor: '#22c55e' }]} />
                            <ThemedText style={styles.breakdownLabel}>Confirmed</ThemedText>
                            <ThemedText style={styles.breakdownValue}>{analytics.registrations.confirmed}</ThemedText>
                        </View>
                        <View style={styles.breakdownItem}>
                            <View style={[styles.breakdownDot, { backgroundColor: '#f59e0b' }]} />
                            <ThemedText style={styles.breakdownLabel}>Pending</ThemedText>
                            <ThemedText style={styles.breakdownValue}>{analytics.registrations.pending}</ThemedText>
                        </View>
                        <View style={styles.breakdownItem}>
                            <View style={[styles.breakdownDot, { backgroundColor: '#ef4444' }]} />
                            <ThemedText style={styles.breakdownLabel}>Cancelled</ThemedText>
                            <ThemedText style={styles.breakdownValue}>{analytics.registrations.cancelled}</ThemedText>
                        </View>
                    </View>
                </Animated.View>

                {/* Attendees Preview */}
                <Animated.View entering={FadeInDown.delay(220)} style={styles.section}>
                    <View style={styles.sectionHeader}>
                        <UserCheck size={20} color="#22c55e" />
                        <ThemedText style={styles.sectionTitle}>Recent Attendees</ThemedText>
                        <ThemedText style={styles.sectionSubtitle}>{attendees.length} total</ThemedText>
                    </View>

                    {attendees.slice(0, 5).map((attendee, index) => (
                        <View key={attendee.id} style={styles.attendeeRow}>
                            <View style={styles.attendeeInfo}>
                                <View style={styles.attendeeAvatar}>
                                    <ThemedText style={styles.attendeeInitial}>
                                        {attendee.name.charAt(0).toUpperCase()}
                                    </ThemedText>
                                </View>
                                <View style={styles.attendeeDetails}>
                                    <ThemedText style={styles.attendeeName}>{attendee.name}</ThemedText>
                                    <ThemedText style={styles.attendeeEmail}>{attendee.email}</ThemedText>
                                </View>
                            </View>
                            <View style={styles.attendeeStatus}>
                                {attendee.check_in_time ? (
                                    <CheckCircle size={18} color="#22c55e" />
                                ) : (
                                    <XCircle size={18} color="#6b7280" />
                                )}
                            </View>
                        </View>
                    ))}
                </Animated.View>

                {/* Capacity */}
                {analytics.capacity.max && (
                    <Animated.View entering={FadeInDown.delay(250)} style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <Target size={20} color="#a855f7" />
                            <ThemedText style={styles.sectionTitle}>Capacity</ThemedText>
                            <ThemedText style={styles.capacityText}>
                                {analytics.capacity.current} / {analytics.capacity.max}
                            </ThemedText>
                        </View>
                        <View style={styles.capacityBar}>
                            <View
                                style={[
                                    styles.capacityFill,
                                    {
                                        width: `${Math.min(analytics.capacity.percentage || 0, 100)}%`,
                                        backgroundColor: analytics.capacity.is_full ? '#ef4444' : '#6366f1'
                                    }
                                ]}
                            />
                        </View>
                        <ThemedText style={styles.capacityPercentage}>
                            {analytics.capacity.percentage}% filled
                            {analytics.capacity.is_full && ' • FULL'}
                        </ThemedText>
                    </Animated.View>
                )}

                {/* Revenue */}
                {analytics.revenue.total > 0 && (
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
                        <View style={styles.sectionHeader}>
                            <DollarSign size={20} color="#22c55e" />
                            <ThemedText style={styles.sectionTitle}>Revenue</ThemedText>
                        </View>
                        <View style={styles.revenueCard}>
                            <ThemedText style={styles.revenueTotal}>
                                {formatCurrency(analytics.revenue.total)}
                            </ThemedText>
                            <ThemedText style={styles.revenueAvg}>
                                Avg. {formatCurrency(analytics.revenue.avg_per_registration)} per registration
                            </ThemedText>
                        </View>
                    </Animated.View>
                )}

                {/* Quick Actions */}
                <Animated.View entering={FadeInDown.delay(350)} style={styles.actionsRow}>
                    <Pressable
                        style={styles.actionButton}
                        onPress={() => {
                            triggerHaptic();
                            navigation.navigate('EventAttendees', { eventId: analytics.event_id });
                        }}
                    >
                        <Users size={20} color="#FFFFFF" />
                        <ThemedText style={styles.actionButtonText}>View Attendees</ThemedText>
                    </Pressable>
                    <Pressable
                        style={[styles.actionButton, styles.actionButtonSecondary]}
                        onPress={() => {
                            triggerHaptic();
                            navigation.navigate('EventScanner', { eventId: analytics.event_id });
                        }}
                    >
                        <UserCheck size={20} color="#6366f1" />
                        <ThemedText style={[styles.actionButtonText, { color: '#6366f1' }]}>
                            Check-in
                        </ThemedText>
                    </Pressable>
                </Animated.View>
            </>
        );
    };

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0f172a", "#050505", "#050505"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
                    <ArrowLeft size={24} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>
                    {eventId ? 'Event Analytics' : 'Analytics Dashboard'}
                </ThemedText>
                {eventId && analytics && (
                    <Pressable onPress={exportToExcel} style={styles.exportHeaderButton} disabled={isExporting}>
                        {isExporting ? (
                            <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                            <Download size={22} color="#FFFFFF" />
                        )}
                    </Pressable>
                )}
                {!eventId && <View style={{ width: 44 }} />}
            </Animated.View>

            {isLoading ? (
                <View style={styles.loadingContainer}>
                    <ActivityIndicator size="large" color="#6366f1" />
                </View>
            ) : (
                <ScrollView
                    style={styles.content}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={() => {
                                setRefreshing(true);
                                loadData();
                            }}
                            tintColor="#6366f1"
                        />
                    }
                >
                    {eventId ? renderEventAnalytics() : renderDashboard()}
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#050505",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 16,
        paddingBottom: 16,
    },
    backButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    exportHeaderButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(99, 102, 241, 0.3)",
        alignItems: "center",
        justifyContent: "center",
    },
    loadingContainer: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    content: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 16,
        paddingBottom: 100,
    },

    // Summary Grid
    summaryGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
        marginBottom: 24,
    },
    summaryCard: {
        width: (width - 44) / 2,
        padding: 16,
        borderRadius: 16,
        alignItems: "center",
    },
    summaryNumber: {
        fontSize: 24,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 8,
    },
    summaryLabel: {
        fontSize: 12,
        color: "#9ca3af",
        marginTop: 4,
    },

    // Section
    section: {
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        padding: 16,
        marginBottom: 16,
    },
    sectionHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
        flex: 1,
    },
    sectionSubtitle: {
        fontSize: 14,
        color: "#6b7280",
    },

    // Event Card
    eventCard: {
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderRadius: 12,
        padding: 16,
        marginBottom: 8,
    },
    eventCardContent: {
        flexDirection: "row",
        alignItems: "center",
    },
    eventInfo: {
        flex: 1,
    },
    eventTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        marginBottom: 8,
    },
    eventTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
        flex: 1,
    },
    statusBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 8,
    },
    statusDot: {
        width: 6,
        height: 6,
        borderRadius: 3,
    },
    statusText: {
        fontSize: 11,
        fontWeight: "600",
        textTransform: "capitalize",
    },
    eventStats: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 12,
    },
    eventStat: {
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
    },
    eventStatText: {
        fontSize: 12,
        color: "#9ca3af",
    },

    // Event Header (Analytics View)
    eventHeader: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        marginBottom: 20,
    },
    eventTitleLarge: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
        flex: 1,
    },
    statusBadgeLarge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 12,
    },
    statusTextLarge: {
        fontSize: 13,
        fontWeight: "600",
        textTransform: "capitalize",
    },

    // Metrics Grid
    metricsGrid: {
        flexDirection: "row",
        gap: 12,
        marginBottom: 16,
    },
    metricCard: {
        flex: 1,
        borderRadius: 16,
        overflow: "hidden",
    },
    metricCardGradient: {
        padding: 16,
        alignItems: "center",
    },
    metricNumber: {
        fontSize: 28,
        fontWeight: "700",
        color: "#FFFFFF",
        marginTop: 8,
    },
    metricLabel: {
        fontSize: 12,
        color: "rgba(255, 255, 255, 0.8)",
        marginTop: 4,
    },

    // Export Section
    exportSection: {
        marginBottom: 16,
    },
    exportCard: {
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.2)",
    },
    exportHeader: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        marginBottom: 16,
    },
    exportHeaderText: {
        flex: 1,
    },
    exportTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    exportSubtitle: {
        fontSize: 13,
        color: "#6b7280",
        marginTop: 2,
    },
    exportPreview: {
        backgroundColor: "rgba(0, 0, 0, 0.3)",
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
    },
    exportPreviewRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.05)",
    },
    exportPreviewLabel: {
        fontSize: 14,
        color: "#9ca3af",
    },
    exportPreviewValue: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    exportButton: {
        borderRadius: 12,
        overflow: "hidden",
    },
    exportButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 14,
    },
    exportButtonText: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // Attendee Row
    attendeeRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.05)",
    },
    attendeeInfo: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
    },
    attendeeAvatar: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: "#6366f1",
        alignItems: "center",
        justifyContent: "center",
    },
    attendeeInitial: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    attendeeDetails: {
        marginLeft: 12,
        flex: 1,
    },
    attendeeName: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    attendeeEmail: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    attendeeStatus: {
        marginLeft: 12,
    },

    // Breakdown
    breakdownGrid: {
        gap: 12,
    },
    breakdownItem: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    breakdownDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    breakdownLabel: {
        fontSize: 14,
        color: "#9ca3af",
        flex: 1,
    },
    breakdownValue: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // Capacity
    capacityText: {
        fontSize: 14,
        color: "#6b7280",
    },
    capacityBar: {
        height: 8,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        borderRadius: 4,
        overflow: "hidden",
    },
    capacityFill: {
        height: "100%",
        borderRadius: 4,
    },
    capacityPercentage: {
        fontSize: 12,
        color: "#9ca3af",
        marginTop: 8,
        textAlign: "right",
    },

    // Revenue
    revenueCard: {
        alignItems: "center",
        padding: 16,
    },
    revenueTotal: {
        fontSize: 32,
        fontWeight: "700",
        color: "#22c55e",
    },
    revenueAvg: {
        fontSize: 13,
        color: "#9ca3af",
        marginTop: 4,
    },

    // Actions
    actionsRow: {
        flexDirection: "row",
        gap: 12,
        marginTop: 8,
    },
    actionButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        backgroundColor: "#6366f1",
        paddingVertical: 14,
        borderRadius: 12,
    },
    actionButtonSecondary: {
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    actionButtonText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },

    // Empty
    emptyState: {
        alignItems: "center",
        paddingVertical: 40,
    },
    emptyTitle: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
        marginTop: 16,
    },
    emptyText: {
        fontSize: 14,
        color: "#6b7280",
        marginTop: 4,
    },
});

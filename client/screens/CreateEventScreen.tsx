import React, { useState, useCallback, useEffect } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    TextInput,
    Platform,
    Alert,
    Image,
    KeyboardAvoidingView,
    ActivityIndicator,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import DateTimePicker from "@react-native-community/datetimepicker";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ArrowLeft,
    Calendar,
    Clock,
    MapPin,
    Users,
    Image as ImageIcon,
    Link,
    Globe,
    Lock,
    Check,
    X,
    Video,
    Building2,
    Info,
    DollarSign,
    ToggleLeft,
    ToggleRight,
    ShieldCheck,
} from "lucide-react-native";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

interface EventFormData {
    title: string;
    description: string;
    cover_image: string | null;
    event_type: "in_person" | "virtual" | "hybrid";
    category: string;
    start_date: Date;
    end_date: Date;
    venue_name: string;
    address: string;
    city: string;
    country: string;
    virtual_link: string;
    max_attendees: string;
    is_public: boolean;
    registration_deadline: Date | null;
    // New fields for enhanced event management
    registration_start_date: Date | null;
    is_paid: boolean;
    ticket_price: string;
    currency: string;
    auto_approve: boolean;
    requires_approval: boolean;
    enable_waitlist: boolean;
}

interface GalleryImage {
    uri: string;
    type: "poster" | "gallery" | "previous_photo";
}

const CATEGORIES = [
    "Networking",
    "Workshop",
    "Conference",
    "Meetup",
    "Seminar",
    "Hackathon",
    "Social",
    "Other",
];

export default function CreateEventScreen({ navigation, route }: { navigation: any; route?: any }) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    // Edit mode params - support both 'mode' and 'editMode' params
    const editMode = route?.params?.editMode || route?.params?.mode === 'edit';
    const eventId = route?.params?.eventId;
    const [eventData, setEventData] = useState<any>(route?.params?.eventData || null);
    const [isLoadingEvent, setIsLoadingEvent] = useState(editMode && !route?.params?.eventData);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [activePicker, setActivePicker] = useState<'startDate' | 'startTime' | 'endDate' | 'endTime' | null>(null);
    const [currentStep, setCurrentStep] = useState(1);
    const [galleryImages, setGalleryImages] = useState<GalleryImage[]>([]);
    const [showSuccess, setShowSuccess] = useState(false);

    const getInitialFormData = (): EventFormData => {
        if (editMode && eventData) {
            return {
                title: eventData.title || "",
                description: eventData.description || "",
                cover_image: eventData.cover_image || null,
                event_type: eventData.event_type || "in_person",
                category: eventData.category || "Networking",
                start_date: new Date(eventData.start_date),
                end_date: new Date(eventData.end_date),
                venue_name: eventData.venue_name || "",
                address: eventData.address || "",
                city: eventData.city || "",
                country: eventData.country || "",
                virtual_link: eventData.virtual_link || "",
                max_attendees: eventData.max_attendees?.toString() || "",
                is_public: eventData.is_public !== false,
                registration_deadline: eventData.registration_deadline ? new Date(eventData.registration_deadline) : null,
                // New fields
                registration_start_date: eventData.registration_start_date ? new Date(eventData.registration_start_date) : null,
                is_paid: eventData.is_paid || false,
                ticket_price: eventData.ticket_price?.toString() || "",
                currency: eventData.currency || "INR",
                auto_approve: eventData.auto_approve !== false,
                requires_approval: eventData.requires_approval || false,
                enable_waitlist: eventData.enable_waitlist !== false,
            };
        }
        return {
            title: "",
            description: "",
            cover_image: null,
            event_type: "in_person",
            category: "Networking",
            start_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000),
            venue_name: "",
            address: "",
            city: "",
            country: "",
            virtual_link: "",
            max_attendees: "",
            is_public: true,
            registration_deadline: null,
            // New fields defaults
            registration_start_date: null,
            is_paid: false,
            ticket_price: "",
            currency: "INR",
            auto_approve: true,
            requires_approval: false,
            enable_waitlist: true,
        };
    };

    const [formData, setFormData] = useState<EventFormData>(getInitialFormData());

    // Fetch event data if in edit mode and not provided
    useEffect(() => {
        const fetchEventData = async () => {
            if (editMode && eventId && !route?.params?.eventData) {
                setIsLoadingEvent(true);
                try {
                    const { data, error } = await supabase
                        .from('events')
                        .select('*')
                        .eq('id', eventId)
                        .single();

                    if (data && !error) {
                        setEventData(data);
                        setFormData({
                            title: data.title || "",
                            description: data.description || "",
                            cover_image: data.cover_image_url || null,
                            event_type: data.event_type || "in_person",
                            category: data.category || "Networking",
                            start_date: new Date(data.start_date),
                            end_date: new Date(data.end_date),
                            venue_name: data.venue_name || "",
                            address: data.address || "",
                            city: data.city || "",
                            country: data.country || "",
                            virtual_link: data.virtual_link || "",
                            max_attendees: data.max_attendees?.toString() || "",
                            is_public: data.is_public !== false,
                            registration_deadline: data.registration_deadline ? new Date(data.registration_deadline) : null,
                            registration_start_date: data.registration_start_date ? new Date(data.registration_start_date) : null,
                            is_paid: data.is_paid || false,
                            ticket_price: data.ticket_price?.toString() || "",
                            currency: data.currency || "INR",
                            auto_approve: data.auto_approve !== false,
                            requires_approval: data.requires_approval || false,
                            enable_waitlist: data.enable_waitlist !== false,
                        });
                    }
                } catch (e) {
                    console.log('Error fetching event for edit:', e);
                } finally {
                    setIsLoadingEvent(false);
                }
            }
        };

        fetchEventData();
    }, [editMode, eventId]);

    const triggerHaptic = async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    };

    const pickImage = async () => {
        triggerHaptic();
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsEditing: true,
            aspect: [16, 9],
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            setFormData(prev => ({ ...prev, cover_image: result.assets[0].uri }));
        }
    };

    const pickGalleryImages = async (type: "poster" | "gallery" | "previous_photo") => {
        triggerHaptic();
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsMultipleSelection: true,
            selectionLimit: 10,
            quality: 0.7,
        });

        if (!result.canceled && result.assets.length > 0) {
            const newImages: GalleryImage[] = result.assets.map(asset => ({
                uri: asset.uri,
                type: type,
            }));
            setGalleryImages(prev => [...prev, ...newImages]);
        }
    };

    const removeGalleryImage = (uri: string) => {
        triggerHaptic();
        setGalleryImages(prev => prev.filter(img => img.uri !== uri));
    };

    const updateField = (field: keyof EventFormData, value: any) => {
        setFormData(prev => ({ ...prev, [field]: value }));
    };

    const formatDate = (date: Date) => {
        return date.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
            year: "numeric",
        });
    };

    const formatTime = (date: Date) => {
        return date.toLocaleTimeString("en-US", {
            hour: "2-digit",
            minute: "2-digit",
        });
    };

    const validateStep = (step: number): boolean => {
        switch (step) {
            case 1:
                if (!formData.title.trim()) {
                    Alert.alert("Required", "Please enter an event title");
                    return false;
                }
                if (!formData.description.trim()) {
                    Alert.alert("Required", "Please add a description");
                    return false;
                }
                return true;
            case 2:
                if (formData.start_date >= formData.end_date) {
                    Alert.alert("Invalid", "End time must be after start time");
                    return false;
                }
                return true;
            case 3:
                if (formData.event_type !== "virtual" && !formData.city.trim()) {
                    Alert.alert("Required", "Please enter the city");
                    return false;
                }
                if (formData.event_type !== "in_person" && !formData.virtual_link.trim()) {
                    Alert.alert("Required", "Please enter the virtual meeting link");
                    return false;
                }
                return true;
            default:
                return true;
        }
    };

    const nextStep = useCallback(() => {
        if (validateStep(currentStep)) {
            triggerHaptic();
            setCurrentStep(prev => Math.min(prev + 1, 6));
        }
    }, [currentStep, formData]);

    const prevStep = useCallback(() => {
        triggerHaptic();
        setCurrentStep(prev => Math.max(prev - 1, 1));
    }, []);

    const handleSubmit = useCallback(async () => {
        if (!user) return;
        if (!validateStep(currentStep)) return;

        setIsSubmitting(true);
        triggerHaptic();

        try {
            // Upload cover image if exists
            let coverImageUrl = null;
            if (formData.cover_image) {
                console.log("Uploading cover image...");
                const fileName = `events/${user.id}/${Date.now()}_cover.jpg`;

                try {
                    const response = await fetch(formData.cover_image);
                    const blob = await response.blob();

                    // Convert to ArrayBuffer for better compatibility
                    const arrayBuffer = await new Response(blob).arrayBuffer();

                    const { data: uploadData, error: uploadError } = await supabase.storage
                        .from("event-images")
                        .upload(fileName, arrayBuffer, {
                            contentType: "image/jpeg",
                            upsert: true
                        });

                    if (uploadError) {
                        console.log("Upload error:", uploadError);
                        Alert.alert("Image Upload Warning", "Could not upload cover image, but event will still be created.");
                    } else if (uploadData) {
                        const { data: urlData } = supabase.storage
                            .from("event-images")
                            .getPublicUrl(fileName);
                        coverImageUrl = urlData.publicUrl;
                        console.log("Cover image uploaded:", coverImageUrl);
                    }
                } catch (imgErr) {
                    console.log("Image upload catch error:", imgErr);
                }
            }

            // Create or update event based on mode
            let eventDataResult: any;

            if (editMode && eventId) {
                // UPDATE existing event
                const { data: updatedEvent, error: updateError } = await supabase
                    .from("events")
                    .update({
                        title: formData.title.trim(),
                        description: formData.description.trim(),
                        cover_image_url: coverImageUrl || eventData?.cover_image_url,
                        event_type: formData.event_type,
                        category: formData.category,
                        start_date: formData.start_date.toISOString(),
                        end_date: formData.end_date.toISOString(),
                        venue_name: formData.venue_name.trim() || null,
                        address: formData.address.trim() || null,
                        city: formData.city.trim() || null,
                        country: formData.country.trim() || null,
                        virtual_link: formData.virtual_link.trim() || null,
                        max_attendees: formData.max_attendees ? parseInt(formData.max_attendees) : null,
                        is_public: formData.is_public,
                        // Enhanced fields
                        registration_start_date: formData.registration_start_date?.toISOString() || null,
                        registration_deadline: formData.registration_deadline?.toISOString() || null,
                        is_paid: formData.is_paid,
                        ticket_price: formData.is_paid && formData.ticket_price ? parseFloat(formData.ticket_price) : 0,
                        currency: formData.currency,
                        auto_approve: formData.auto_approve,
                        requires_approval: formData.requires_approval,
                        enable_waitlist: formData.enable_waitlist,
                        status: 'published',
                    })
                    .eq("id", eventId)
                    .select()
                    .single();

                if (updateError) throw updateError;
                eventDataResult = updatedEvent;
            } else {
                // CREATE new event
                const { data: newEvent, error: eventError } = await supabase
                    .from("events")
                    .insert({
                        organizer_id: user.id,
                        title: formData.title.trim(),
                        description: formData.description.trim(),
                        cover_image_url: coverImageUrl,
                        event_type: formData.event_type,
                        category: formData.category,
                        start_date: formData.start_date.toISOString(),
                        end_date: formData.end_date.toISOString(),
                        venue_name: formData.venue_name.trim() || null,
                        address: formData.address.trim() || null,
                        city: formData.city.trim() || null,
                        country: formData.country.trim() || null,
                        virtual_link: formData.virtual_link.trim() || null,
                        max_attendees: formData.max_attendees ? parseInt(formData.max_attendees) : null,
                        is_public: formData.is_public,
                        current_attendees: 0,
                        // Enhanced fields
                        registration_start_date: formData.registration_start_date?.toISOString() || null,
                        registration_deadline: formData.registration_deadline?.toISOString() || null,
                        is_paid: formData.is_paid,
                        ticket_price: formData.is_paid && formData.ticket_price ? parseFloat(formData.ticket_price) : 0,
                        currency: formData.currency,
                        auto_approve: formData.auto_approve,
                        requires_approval: formData.requires_approval,
                        enable_waitlist: formData.enable_waitlist,
                        status: 'published',
                    })
                    .select()
                    .single();

                if (eventError) throw eventError;
                eventDataResult = newEvent;

                // Assign creator as chairman (only for new events)
                await supabase.from("event_roles").insert({
                    event_id: eventDataResult.id,
                    user_id: user.id,
                    role: "chairman",
                    assigned_by: user.id,
                });
            }

            // Upload gallery images (for both create and edit)
            if (galleryImages.length > 0) {
                console.log(`Uploading ${galleryImages.length} gallery images...`);

                for (let i = 0; i < galleryImages.length; i++) {
                    const img = galleryImages[i];
                    const fileName = `${user.id}/${eventDataResult.id}/${Date.now()}_${i}.jpg`;

                    try {
                        const response = await fetch(img.uri);
                        const blob = await response.blob();
                        const arrayBuffer = await new Response(blob).arrayBuffer();

                        const { data: uploadData, error: storageError } = await supabase.storage
                            .from("event-images")
                            .upload(fileName, arrayBuffer, {
                                contentType: "image/jpeg",
                                upsert: true
                            });

                        if (storageError) {
                            console.log(`Storage upload error for image ${i}:`, storageError);
                            continue;
                        }

                        if (uploadData) {
                            const { data: urlData } = supabase.storage
                                .from("event-images")
                                .getPublicUrl(fileName);

                            const mediaUrl = urlData.publicUrl;
                            console.log(`Image ${i} uploaded: ${mediaUrl}`);

                            // Try RPC first, fallback to direct insert
                            const { data: rpcResult, error: rpcError } = await supabase.rpc("add_event_media", {
                                p_event_id: eventDataResult.id,
                                p_media_url: mediaUrl,
                                p_media_type: img.type,
                                p_title: null,
                                p_description: null,
                                p_thumbnail_url: null,
                                p_duration_seconds: null,
                                p_is_featured: i === 0
                            });

                            if (rpcError || !rpcResult?.success) {
                                console.log(`RPC failed for image ${i}, using direct insert:`, rpcError?.message);

                                // Fallback: Direct insert
                                const { error: insertError } = await supabase
                                    .from("event_media")
                                    .insert({
                                        event_id: eventDataResult.id,
                                        media_url: mediaUrl,
                                        media_type: img.type,
                                        is_featured: i === 0,
                                        display_order: i,
                                        uploaded_by: user.id
                                    });

                                if (insertError) {
                                    console.log(`Direct insert also failed for image ${i}:`, insertError.message);
                                } else {
                                    console.log(`Image ${i} saved via direct insert`);
                                }
                            } else {
                                console.log(`Image ${i} saved via RPC`);
                            }
                        }
                    } catch (uploadErr: any) {
                        console.log(`Gallery upload error for image ${i}:`, uploadErr?.message);
                    }
                }
            }

            await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setShowSuccess(true);

            // Navigate after animation
            setTimeout(() => {
                navigation.replace("EventDetail", { eventId: eventDataResult.id });
            }, 2500);

        } catch (e: any) {
            console.log(`${editMode ? "Update" : "Create"} event error:`, e);
            Alert.alert("Error", e.message || `Could not ${editMode ? "update" : "create"} event`);
        } finally {
            setIsSubmitting(false);
        }
    }, [user, currentStep, editMode, eventId, formData, galleryImages, navigation]);

    const renderSuccessView = () => (
        <Animated.View
            entering={FadeIn}
            style={[StyleSheet.absoluteFill, styles.successContainer]}
        >
            <LinearGradient
                colors={["#0f172a", "#050505"]}
                style={StyleSheet.absoluteFill}
            />
            <Animated.View
                entering={FadeInDown.springify().damping(12)}
                style={styles.successContent}
            >
                <View style={styles.successIconContainer}>
                    <LinearGradient
                        colors={["#22c55e", "#16a34a"]}
                        style={StyleSheet.absoluteFill}
                    />
                    <Check size={48} color="#FFFFFF" strokeWidth={3} />
                </View>
                <ThemedText style={styles.successTitle}>
                    {editMode ? "Event Updated!" : "Event Created!"}
                </ThemedText>
                <ThemedText style={styles.successText}>
                    {editMode
                        ? "Your changes have been successfully saved."
                        : "Your event is now live and ready to share!"}
                </ThemedText>

                {galleryImages.length > 0 && (
                    <Animated.View
                        entering={FadeInDown.delay(400).springify()}
                        style={styles.successBadge}
                    >
                        <ImageIcon size={14} color="#a855f7" />
                        <ThemedText style={styles.successBadgeText}>
                            {galleryImages.length} photos uploaded
                        </ThemedText>
                    </Animated.View>
                )}
            </Animated.View>
        </Animated.View>
    );

    const renderStep1 = () => (
        <Animated.View entering={FadeInDown}>
            <ThemedText style={styles.stepTitle}>Basic Information</ThemedText>

            {/* Cover Image */}
            <Pressable onPress={pickImage} style={styles.coverPicker}>
                {formData.cover_image ? (
                    <Image source={{ uri: formData.cover_image }} style={styles.coverPreview} />
                ) : (
                    <View style={styles.coverPlaceholder}>
                        <ImageIcon size={40} color="#6366f1" />
                        <ThemedText style={styles.coverText}>Add Cover Image</ThemedText>
                        <ThemedText style={styles.coverHint}>16:9 ratio recommended</ThemedText>
                    </View>
                )}
            </Pressable>

            {/* Title */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Event Title *</ThemedText>
                <TextInput
                    style={styles.input}
                    placeholder="Give your event a catchy name"
                    placeholderTextColor="#6b7280"
                    value={formData.title}
                    onChangeText={(v) => updateField("title", v)}
                    maxLength={100}
                />
            </View>

            {/* Description */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Description *</ThemedText>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder="Tell people what your event is about..."
                    placeholderTextColor="#6b7280"
                    value={formData.description}
                    onChangeText={(v) => updateField("description", v)}
                    multiline
                    numberOfLines={4}
                    maxLength={1000}
                />
            </View>

            {/* Category */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Category</ThemedText>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.categoryRow}>
                        {CATEGORIES.map((cat) => (
                            <Pressable
                                key={cat}
                                onPress={() => { triggerHaptic(); updateField("category", cat); }}
                                style={[
                                    styles.categoryChip,
                                    formData.category === cat && styles.categoryChipActive,
                                ]}
                            >
                                <ThemedText style={[
                                    styles.categoryText,
                                    formData.category === cat && styles.categoryTextActive,
                                ]}>
                                    {cat}
                                </ThemedText>
                            </Pressable>
                        ))}
                    </View>
                </ScrollView>
            </View>
        </Animated.View>
    );

    const renderStep2 = () => {
        const togglePicker = (picker: 'startDate' | 'startTime' | 'endDate' | 'endTime') => {
            triggerHaptic();
            setActivePicker(current => current === picker ? null : picker);
        };

        const handleDateChange = (field: 'start_date' | 'end_date', date: Date | undefined) => {
            if (date) {
                updateField(field, date);
            }
            // Don't close the picker - let user keep adjusting
        };

        const closePicker = () => {
            setActivePicker(null);
        };

        return (
            <Animated.View entering={FadeInDown}>
                <ThemedText style={styles.stepTitle}>Date & Time</ThemedText>

                {/* Event Type */}
                <View style={styles.inputGroup}>
                    <ThemedText style={styles.label}>Event Type</ThemedText>
                    <View style={styles.eventTypeRow}>
                        {[
                            { key: "in_person", label: "In Person", icon: Building2 },
                            { key: "virtual", label: "Virtual", icon: Video },
                            { key: "hybrid", label: "Hybrid", icon: Globe },
                        ].map((type) => (
                            <Pressable
                                key={type.key}
                                onPress={() => { triggerHaptic(); updateField("event_type", type.key); closePicker(); }}
                                style={[
                                    styles.eventTypeButton,
                                    formData.event_type === type.key && styles.eventTypeButtonActive,
                                ]}
                            >
                                <type.icon
                                    size={18}
                                    color={formData.event_type === type.key ? "#FFFFFF" : "#9ca3af"}
                                />
                                <ThemedText
                                    style={[
                                        styles.eventTypeText,
                                        formData.event_type === type.key && styles.eventTypeTextActive,
                                    ]}
                                >
                                    {type.label}
                                </ThemedText>
                            </Pressable>
                        ))}
                    </View>
                </View>

                {/* Start Date/Time */}
                <View style={styles.inputGroup}>
                    <ThemedText style={styles.label}>Starts</ThemedText>
                    <View style={styles.dateTimeRow}>
                        <Pressable
                            style={[
                                styles.dateButton,
                                activePicker === 'startDate' && styles.dateButtonActive,
                            ]}
                            onPress={() => togglePicker('startDate')}
                        >
                            <Calendar size={18} color={activePicker === 'startDate' ? "#FFFFFF" : "#6366f1"} />
                            <ThemedText style={[
                                styles.dateButtonText,
                                activePicker === 'startDate' && styles.dateButtonTextActive,
                            ]}>
                                {formatDate(formData.start_date)}
                            </ThemedText>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.timeButton,
                                activePicker === 'startTime' && styles.timeButtonActive,
                            ]}
                            onPress={() => togglePicker('startTime')}
                        >
                            <Clock size={18} color={activePicker === 'startTime' ? "#FFFFFF" : "#a855f7"} />
                            <ThemedText style={[
                                styles.dateButtonText,
                                activePicker === 'startTime' && styles.dateButtonTextActive,
                            ]}>
                                {formatTime(formData.start_date)}
                            </ThemedText>
                        </Pressable>
                    </View>
                </View>

                {/* Start Date Picker - Inline Expanded */}
                {activePicker === 'startDate' && (
                    <Animated.View entering={FadeInDown.duration(200)} style={styles.pickerContainer}>
                        <View style={styles.pickerHeader}>
                            <ThemedText style={styles.pickerTitle}>Select Start Date</ThemedText>
                            <Pressable onPress={closePicker} style={styles.pickerDoneButton}>
                                <ThemedText style={styles.pickerDoneText}>Done</ThemedText>
                            </Pressable>
                        </View>
                        <DateTimePicker
                            value={formData.start_date}
                            mode="date"
                            display="spinner"
                            onChange={(e, date) => handleDateChange("start_date", date)}
                            minimumDate={new Date()}
                            themeVariant="dark"
                            style={styles.inlinePicker}
                        />
                    </Animated.View>
                )}

                {/* Start Time Picker - Inline Expanded */}
                {activePicker === 'startTime' && (
                    <Animated.View entering={FadeInDown.duration(200)} style={styles.pickerContainer}>
                        <View style={styles.pickerHeader}>
                            <ThemedText style={styles.pickerTitle}>Select Start Time</ThemedText>
                            <Pressable onPress={closePicker} style={styles.pickerDoneButton}>
                                <ThemedText style={styles.pickerDoneText}>Done</ThemedText>
                            </Pressable>
                        </View>
                        <DateTimePicker
                            value={formData.start_date}
                            mode="time"
                            display="spinner"
                            onChange={(e, date) => handleDateChange("start_date", date)}
                            themeVariant="dark"
                            style={styles.inlinePicker}
                        />
                    </Animated.View>
                )}

                {/* End Date/Time */}
                <View style={styles.inputGroup}>
                    <ThemedText style={styles.label}>Ends</ThemedText>
                    <View style={styles.dateTimeRow}>
                        <Pressable
                            style={[
                                styles.dateButton,
                                activePicker === 'endDate' && styles.dateButtonActive,
                            ]}
                            onPress={() => togglePicker('endDate')}
                        >
                            <Calendar size={18} color={activePicker === 'endDate' ? "#FFFFFF" : "#6366f1"} />
                            <ThemedText style={[
                                styles.dateButtonText,
                                activePicker === 'endDate' && styles.dateButtonTextActive,
                            ]}>
                                {formatDate(formData.end_date)}
                            </ThemedText>
                        </Pressable>
                        <Pressable
                            style={[
                                styles.timeButton,
                                activePicker === 'endTime' && styles.timeButtonActive,
                            ]}
                            onPress={() => togglePicker('endTime')}
                        >
                            <Clock size={18} color={activePicker === 'endTime' ? "#FFFFFF" : "#a855f7"} />
                            <ThemedText style={[
                                styles.dateButtonText,
                                activePicker === 'endTime' && styles.dateButtonTextActive,
                            ]}>
                                {formatTime(formData.end_date)}
                            </ThemedText>
                        </Pressable>
                    </View>
                </View>

                {/* End Date Picker - Inline Expanded */}
                {activePicker === 'endDate' && (
                    <Animated.View entering={FadeInDown.duration(200)} style={styles.pickerContainer}>
                        <View style={styles.pickerHeader}>
                            <ThemedText style={styles.pickerTitle}>Select End Date</ThemedText>
                            <Pressable onPress={closePicker} style={styles.pickerDoneButton}>
                                <ThemedText style={styles.pickerDoneText}>Done</ThemedText>
                            </Pressable>
                        </View>
                        <DateTimePicker
                            value={formData.end_date}
                            mode="date"
                            display="spinner"
                            onChange={(e, date) => handleDateChange("end_date", date)}
                            minimumDate={formData.start_date}
                            themeVariant="dark"
                            style={styles.inlinePicker}
                        />
                    </Animated.View>
                )}

                {/* End Time Picker - Inline Expanded */}
                {activePicker === 'endTime' && (
                    <Animated.View entering={FadeInDown.duration(200)} style={styles.pickerContainer}>
                        <View style={styles.pickerHeader}>
                            <ThemedText style={styles.pickerTitle}>Select End Time</ThemedText>
                            <Pressable onPress={closePicker} style={styles.pickerDoneButton}>
                                <ThemedText style={styles.pickerDoneText}>Done</ThemedText>
                            </Pressable>
                        </View>
                        <DateTimePicker
                            value={formData.end_date}
                            mode="time"
                            display="spinner"
                            onChange={(e, date) => handleDateChange("end_date", date)}
                            themeVariant="dark"
                            style={styles.inlinePicker}
                        />
                    </Animated.View>
                )}
            </Animated.View>
        );
    };

    const renderStep3 = () => (
        <Animated.View entering={FadeInDown}>
            <ThemedText style={styles.stepTitle}>Location</ThemedText>

            {formData.event_type !== "virtual" && (
                <>
                    <View style={styles.inputGroup}>
                        <ThemedText style={styles.label}>Venue Name</ThemedText>
                        <TextInput
                            style={styles.input}
                            placeholder="e.g., Convention Center Hall A"
                            placeholderTextColor="#6b7280"
                            value={formData.venue_name}
                            onChangeText={(v) => updateField("venue_name", v)}
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <ThemedText style={styles.label}>Address</ThemedText>
                        <TextInput
                            style={styles.input}
                            placeholder="Street address"
                            placeholderTextColor="#6b7280"
                            value={formData.address}
                            onChangeText={(v) => updateField("address", v)}
                        />
                    </View>

                    <View style={styles.rowInputs}>
                        <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                            <ThemedText style={styles.label}>City *</ThemedText>
                            <TextInput
                                style={styles.input}
                                placeholder="City"
                                placeholderTextColor="#6b7280"
                                value={formData.city}
                                onChangeText={(v) => updateField("city", v)}
                            />
                        </View>
                        <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                            <ThemedText style={styles.label}>Country</ThemedText>
                            <TextInput
                                style={styles.input}
                                placeholder="Country"
                                placeholderTextColor="#6b7280"
                                value={formData.country}
                                onChangeText={(v) => updateField("country", v)}
                            />
                        </View>
                    </View>
                </>
            )}

            {formData.event_type !== "in_person" && (
                <View style={styles.inputGroup}>
                    <ThemedText style={styles.label}>Virtual Meeting Link *</ThemedText>
                    <TextInput
                        style={styles.input}
                        placeholder="https://meet.google.com/..."
                        placeholderTextColor="#6b7280"
                        value={formData.virtual_link}
                        onChangeText={(v) => updateField("virtual_link", v)}
                        autoCapitalize="none"
                        keyboardType="url"
                    />
                </View>
            )}
        </Animated.View>
    );

    const renderStep4 = () => (
        <Animated.View entering={FadeInDown}>
            <ThemedText style={styles.stepTitle}>Settings</ThemedText>

            {/* Max Attendees */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Max Attendees (optional)</ThemedText>
                <TextInput
                    style={styles.input}
                    placeholder="Leave empty for unlimited"
                    placeholderTextColor="#6b7280"
                    value={formData.max_attendees}
                    onChangeText={(v) => updateField("max_attendees", v.replace(/[^0-9]/g, ""))}
                    keyboardType="number-pad"
                />
            </View>

            {/* Visibility */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Visibility</ThemedText>
                <View style={styles.visibilityRow}>
                    <Pressable
                        onPress={() => { triggerHaptic(); updateField("is_public", true); }}
                        style={[styles.visibilityOption, formData.is_public && styles.visibilityActive]}
                    >
                        <Globe size={20} color={formData.is_public ? "#FFFFFF" : "#6b7280"} />
                        <View style={styles.visibilityInfo}>
                            <ThemedText style={[styles.visibilityTitle, formData.is_public && styles.visibilityTitleActive]}>
                                Public
                            </ThemedText>
                            <ThemedText style={styles.visibilityDesc}>Anyone can find and join</ThemedText>
                        </View>
                    </Pressable>
                    <Pressable
                        onPress={() => { triggerHaptic(); updateField("is_public", false); }}
                        style={[styles.visibilityOption, !formData.is_public && styles.visibilityActive]}
                    >
                        <Lock size={20} color={!formData.is_public ? "#FFFFFF" : "#6b7280"} />
                        <View style={styles.visibilityInfo}>
                            <ThemedText style={[styles.visibilityTitle, !formData.is_public && styles.visibilityTitleActive]}>
                                Private
                            </ThemedText>
                            <ThemedText style={styles.visibilityDesc}>Invite only</ThemedText>
                        </View>
                    </Pressable>
                </View>
            </View>

            {/* Summary */}
            <View style={styles.summaryCard}>
                <ThemedText style={styles.summaryTitle}>Event Summary</ThemedText>
                <View style={styles.summaryRow}>
                    <ThemedText style={styles.summaryLabel}>Title</ThemedText>
                    <ThemedText style={styles.summaryValue}>{formData.title || "-"}</ThemedText>
                </View>
                <View style={styles.summaryRow}>
                    <ThemedText style={styles.summaryLabel}>Type</ThemedText>
                    <ThemedText style={styles.summaryValue}>{formData.event_type.replace("_", " ")}</ThemedText>
                </View>
                <View style={styles.summaryRow}>
                    <ThemedText style={styles.summaryLabel}>Date</ThemedText>
                    <ThemedText style={styles.summaryValue}>{formatDate(formData.start_date)}</ThemedText>
                </View>
                <View style={styles.summaryRow}>
                    <ThemedText style={styles.summaryLabel}>Location</ThemedText>
                    <ThemedText style={styles.summaryValue}>
                        {formData.city || formData.virtual_link || "-"}
                    </ThemedText>
                </View>
            </View>
        </Animated.View>
    );

    const renderStep5 = () => (
        <Animated.View entering={FadeInDown}>
            <ThemedText style={styles.stepTitle}>Gallery & Media</ThemedText>
            <ThemedText style={styles.stepSubtitle}>
                Add posters and photos from previous events to make your event more attractive
            </ThemedText>

            {/* Event Poster */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Event Posters</ThemedText>
                <View style={styles.mediaGrid}>
                    {galleryImages.filter(img => img.type === "poster").map((img, idx) => (
                        <View key={idx} style={styles.mediaThumb}>
                            <Image source={{ uri: img.uri }} style={styles.mediaImage} />
                            <Pressable
                                style={styles.removeButton}
                                onPress={() => removeGalleryImage(img.uri)}
                            >
                                <X size={14} color="#FFFFFF" />
                            </Pressable>
                        </View>
                    ))}
                    <Pressable
                        style={styles.addMediaButton}
                        onPress={() => pickGalleryImages("poster")}
                    >
                        <ImageIcon size={24} color="#6366f1" />
                        <ThemedText style={styles.addMediaText}>Add Poster</ThemedText>
                    </Pressable>
                </View>
            </View>

            {/* Gallery Photos */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Event Gallery</ThemedText>
                <View style={styles.mediaGrid}>
                    {galleryImages.filter(img => img.type === "gallery").map((img, idx) => (
                        <View key={idx} style={styles.mediaThumb}>
                            <Image source={{ uri: img.uri }} style={styles.mediaImage} />
                            <Pressable
                                style={styles.removeButton}
                                onPress={() => removeGalleryImage(img.uri)}
                            >
                                <X size={14} color="#FFFFFF" />
                            </Pressable>
                        </View>
                    ))}
                    <Pressable
                        style={styles.addMediaButton}
                        onPress={() => pickGalleryImages("gallery")}
                    >
                        <ImageIcon size={24} color="#6366f1" />
                        <ThemedText style={styles.addMediaText}>Add Photos</ThemedText>
                    </Pressable>
                </View>
            </View>

            {/* Previous Event Photos */}
            <View style={styles.inputGroup}>
                <ThemedText style={styles.label}>Previous Event Photos (Optional)</ThemedText>
                <ThemedText style={styles.inputHint}>
                    Share memories from your previous events to build trust
                </ThemedText>
                <View style={styles.mediaGrid}>
                    {galleryImages.filter(img => img.type === "previous_photo").map((img, idx) => (
                        <View key={idx} style={styles.mediaThumb}>
                            <Image source={{ uri: img.uri }} style={styles.mediaImage} />
                            <Pressable
                                style={styles.removeButton}
                                onPress={() => removeGalleryImage(img.uri)}
                            >
                                <X size={14} color="#FFFFFF" />
                            </Pressable>
                        </View>
                    ))}
                    <Pressable
                        style={styles.addMediaButton}
                        onPress={() => pickGalleryImages("previous_photo")}
                    >
                        <ImageIcon size={24} color="#6366f1" />
                        <ThemedText style={styles.addMediaText}>Add Previous</ThemedText>
                    </Pressable>
                </View>
            </View>

            {/* Media Summary */}
            <View style={styles.mediaSummary}>
                <ThemedText style={styles.mediaSummaryText}>
                    {galleryImages.length === 0
                        ? "No media added yet"
                        : `${galleryImages.length} photo${galleryImages.length > 1 ? "s" : ""} ready to upload`
                    }
                </ThemedText>
            </View>
        </Animated.View>
    );

    const renderStep6 = () => (
        <Animated.View entering={FadeInDown}>
            <ThemedText style={styles.stepTitle}>Advanced Settings</ThemedText>
            <ThemedText style={styles.stepSubtitle}>
                Configure registration, payments, and approval settings
            </ThemedText>

            {/* Paid Event Toggle */}
            <View style={styles.inputGroup}>
                <Pressable
                    style={styles.toggleRow}
                    onPress={() => updateField("is_paid", !formData.is_paid)}
                >
                    <View style={styles.toggleInfo}>
                        <DollarSign size={20} color="#22c55e" />
                        <View style={styles.toggleTextContainer}>
                            <ThemedText style={styles.toggleLabel}>Paid Event</ThemedText>
                            <ThemedText style={styles.toggleHint}>Charge for attendance</ThemedText>
                        </View>
                    </View>
                    {formData.is_paid ? (
                        <ToggleRight size={32} color="#6366f1" />
                    ) : (
                        <ToggleLeft size={32} color="#6b7280" />
                    )}
                </Pressable>

                {formData.is_paid && (
                    <View style={styles.nestedInput}>
                        <ThemedText style={styles.label}>Ticket Price</ThemedText>
                        <View style={styles.priceRow}>
                            <TextInput
                                style={[styles.input, styles.priceInput]}
                                value={formData.ticket_price}
                                onChangeText={(v) => updateField("ticket_price", v.replace(/[^0-9.]/g, ""))}
                                placeholder="0.00"
                                placeholderTextColor="#6b7280"
                                keyboardType="decimal-pad"
                            />
                            <View style={styles.currencyBadge}>
                                <ThemedText style={styles.currencyText}>{formData.currency}</ThemedText>
                            </View>
                        </View>
                    </View>
                )}
            </View>

            {/* Require Approval Toggle */}
            <View style={styles.inputGroup}>
                <Pressable
                    style={styles.toggleRow}
                    onPress={() => {
                        updateField("requires_approval", !formData.requires_approval);
                        if (!formData.requires_approval) {
                            updateField("auto_approve", false);
                        }
                    }}
                >
                    <View style={styles.toggleInfo}>
                        <ShieldCheck size={20} color="#f59e0b" />
                        <View style={styles.toggleTextContainer}>
                            <ThemedText style={styles.toggleLabel}>Require Approval</ThemedText>
                            <ThemedText style={styles.toggleHint}>Manually approve each registration</ThemedText>
                        </View>
                    </View>
                    {formData.requires_approval ? (
                        <ToggleRight size={32} color="#6366f1" />
                    ) : (
                        <ToggleLeft size={32} color="#6b7280" />
                    )}
                </Pressable>
            </View>

            {/* Enable Waitlist Toggle */}
            <View style={styles.inputGroup}>
                <Pressable
                    style={styles.toggleRow}
                    onPress={() => updateField("enable_waitlist", !formData.enable_waitlist)}
                >
                    <View style={styles.toggleInfo}>
                        <Users size={20} color="#6366f1" />
                        <View style={styles.toggleTextContainer}>
                            <ThemedText style={styles.toggleLabel}>Enable Waitlist</ThemedText>
                            <ThemedText style={styles.toggleHint}>Allow signups when event is full</ThemedText>
                        </View>
                    </View>
                    {formData.enable_waitlist ? (
                        <ToggleRight size={32} color="#6366f1" />
                    ) : (
                        <ToggleLeft size={32} color="#6b7280" />
                    )}
                </Pressable>
            </View>

            {/* Registration Window Info */}
            <View style={styles.infoCard}>
                <Info size={18} color="#6366f1" />
                <View style={styles.infoContent}>
                    <ThemedText style={styles.infoTitle}>Registration Window</ThemedText>
                    <ThemedText style={styles.infoText}>
                        Registrations open: Now{'\n'}
                        Registrations close: When event starts{'\n'}
                        {formData.registration_deadline && `Deadline: ${formatDate(formData.registration_deadline)}`}
                    </ThemedText>
                </View>
            </View>

            {/* Summary */}
            <View style={styles.settingsSummary}>
                <ThemedText style={styles.summaryTitle}>Settings Summary</ThemedText>
                <View style={styles.summaryItem}>
                    <ThemedText style={styles.summaryLabel}>Event Type</ThemedText>
                    <ThemedText style={styles.summaryValue}>
                        {formData.is_paid ? `Paid (${formData.currency} ${formData.ticket_price || '0'})` : 'Free'}
                    </ThemedText>
                </View>
                <View style={styles.summaryItem}>
                    <ThemedText style={styles.summaryLabel}>Approval</ThemedText>
                    <ThemedText style={styles.summaryValue}>
                        {formData.requires_approval ? 'Manual' : 'Automatic'}
                    </ThemedText>
                </View>
                <View style={styles.summaryItem}>
                    <ThemedText style={styles.summaryLabel}>Waitlist</ThemedText>
                    <ThemedText style={styles.summaryValue}>
                        {formData.enable_waitlist ? 'Enabled' : 'Disabled'}
                    </ThemedText>
                </View>
            </View>
        </Animated.View>
    );

    return (
        <KeyboardAvoidingView
            style={styles.container}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
            {showSuccess ? (
                renderSuccessView()
            ) : (
                <>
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
                            <X size={24} color="#FFFFFF" />
                        </Pressable>
                        <ThemedText style={styles.headerTitle}>{editMode ? "Edit Event" : "Create Event"}</ThemedText>
                        <View style={{ width: 44 }} />
                    </Animated.View>

                    {/* Progress Indicator */}
                    <View style={styles.progressContainer}>
                        {[1, 2, 3, 4, 5, 6].map((step) => (
                            <View key={step} style={styles.progressStep}>
                                <View style={[
                                    styles.progressDot,
                                    currentStep >= step && styles.progressDotActive,
                                    currentStep === step && styles.progressDotCurrent,
                                ]}>
                                    {currentStep > step && <Check size={12} color="#FFFFFF" />}
                                </View>
                                {step < 6 && (
                                    <View style={[
                                        styles.progressLine,
                                        currentStep > step && styles.progressLineActive,
                                    ]} />
                                )}
                            </View>
                        ))}
                    </View>

                    {/* Form Content */}
                    <ScrollView
                        style={styles.scrollView}
                        contentContainerStyle={styles.scrollContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        {currentStep === 1 && renderStep1()}
                        {currentStep === 2 && renderStep2()}
                        {currentStep === 3 && renderStep3()}
                        {currentStep === 4 && renderStep4()}
                        {currentStep === 5 && renderStep5()}
                        {currentStep === 6 && renderStep6()}
                    </ScrollView>

                    {/* Bottom Buttons */}
                    <Animated.View
                        entering={FadeIn}
                        style={[styles.bottomBar, { paddingBottom: insets.bottom + 16 }]}
                    >
                        {currentStep > 1 && (
                            <Pressable onPress={prevStep} style={styles.secondaryButton}>
                                <ThemedText style={styles.secondaryButtonText}>Back</ThemedText>
                            </Pressable>
                        )}

                        {currentStep < 6 ? (
                            <Pressable onPress={nextStep} style={styles.primaryButton}>
                                <LinearGradient
                                    colors={["#6366f1", "#a855f7"]}
                                    style={styles.primaryButtonGradient}
                                >
                                    <ThemedText style={styles.primaryButtonText}>
                                        {currentStep === 5 ? "Settings" : "Next"}
                                    </ThemedText>
                                </LinearGradient>
                            </Pressable>
                        ) : (
                            <Pressable
                                onPress={handleSubmit}
                                style={styles.primaryButton}
                                disabled={isSubmitting}
                            >
                                <LinearGradient
                                    colors={["#22c55e", "#16a34a"]}
                                    style={styles.primaryButtonGradient}
                                >
                                    {isSubmitting ? (
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                    ) : (
                                        <ThemedText style={styles.primaryButtonText}>{editMode ? "Save Changes" : "Create Event"}</ThemedText>
                                    )}
                                </LinearGradient>
                            </Pressable>
                        )}
                    </Animated.View>
                </>
            )}
        </KeyboardAvoidingView>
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
        paddingBottom: 12,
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
        fontWeight: "600",
        color: "#FFFFFF",
    },
    progressContainer: {
        flexDirection: "row",
        justifyContent: "center",
        alignItems: "center",
        paddingHorizontal: 40,
        paddingVertical: 16,
    },
    progressStep: {
        flexDirection: "row",
        alignItems: "center",
    },
    progressDot: {
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
        justifyContent: "center",
    },
    progressDotActive: {
        backgroundColor: "#6366f1",
    },
    progressDotCurrent: {
        borderWidth: 2,
        borderColor: "#a855f7",
    },
    progressLine: {
        width: 40,
        height: 2,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        marginHorizontal: 4,
    },
    progressLineActive: {
        backgroundColor: "#6366f1",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 100,
    },
    stepTitle: {
        fontSize: 22,
        fontWeight: "700",
        color: "#FFFFFF",
        marginBottom: 24,
    },
    coverPicker: {
        height: 180,
        borderRadius: 16,
        overflow: "hidden",
        marginBottom: 24,
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.3)",
        borderStyle: "dashed",
    },
    coverPreview: {
        width: "100%",
        height: "100%",
    },
    coverPlaceholder: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
    },
    coverText: {
        fontSize: 16,
        color: "#6366f1",
        marginTop: 8,
        fontWeight: "600",
    },
    coverHint: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 4,
    },
    inputGroup: {
        marginBottom: 20,
    },
    label: {
        fontSize: 14,
        fontWeight: "600",
        color: "#9ca3af",
        marginBottom: 8,
    },
    input: {
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderRadius: 12,
        padding: 16,
        fontSize: 16,
        color: "#FFFFFF",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    textArea: {
        minHeight: 100,
        textAlignVertical: "top",
    },
    categoryRow: {
        flexDirection: "row",
        gap: 8,
    },
    categoryChip: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 20,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    categoryChipActive: {
        backgroundColor: "#6366f1",
        borderColor: "#6366f1",
    },
    categoryText: {
        fontSize: 14,
        color: "#9ca3af",
    },
    categoryTextActive: {
        color: "#FFFFFF",
        fontWeight: "600",
    },
    eventTypeRow: {
        flexDirection: "row",
        gap: 10,
    },
    eventTypeOption: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        padding: 14,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    eventTypeActive: {
        backgroundColor: "#6366f1",
        borderColor: "#6366f1",
    },
    eventTypeText: {
        fontSize: 13,
        color: "#9ca3af",
    },
    eventTypeTextActive: {
        color: "#FFFFFF",
        fontWeight: "600",
    },
    dateTimeRow: {
        flexDirection: "row",
        gap: 10,
    },
    dateButton: {
        flex: 2,
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        padding: 14,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    successContainer: {
        zIndex: 100,
        justifyContent: "center",
        alignItems: "center",
    },
    successContent: {
        alignItems: "center",
        padding: 32,
    },
    successIconContainer: {
        width: 100,
        height: 100,
        borderRadius: 50,
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 24,
        overflow: "hidden",
        elevation: 10,
        shadowColor: "#22c55e",
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 16,
    },
    successTitle: {
        fontSize: 32,
        fontWeight: "800",
        color: "#FFFFFF",
        textAlign: "center",
        marginBottom: 12,
    },
    successText: {
        fontSize: 16,
        color: "#9ca3af",
        textAlign: "center",
        marginBottom: 24,
    },
    successBadge: {
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        backgroundColor: "rgba(168, 85, 247, 0.1)",
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: "rgba(168, 85, 247, 0.3)",
    },
    successBadgeText: {
        color: "#d8b4fe",
        fontWeight: "600",
        fontSize: 14,
    },
    timeButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        padding: 14,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    dateButtonText: {
        fontSize: 14,
        color: "#FFFFFF",
    },
    rowInputs: {
        flexDirection: "row",
    },
    visibilityRow: {
        gap: 10,
    },
    visibilityOption: {
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 16,
        borderRadius: 12,
        backgroundColor: "rgba(255, 255, 255, 0.06)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
        marginBottom: 10,
    },
    visibilityActive: {
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        borderColor: "#6366f1",
    },
    visibilityInfo: {
        flex: 1,
    },
    visibilityTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#9ca3af",
    },
    visibilityTitleActive: {
        color: "#FFFFFF",
    },
    visibilityDesc: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    summaryCard: {
        backgroundColor: "rgba(34, 197, 94, 0.1)",
        borderRadius: 16,
        padding: 20,
        borderWidth: 1,
        borderColor: "rgba(34, 197, 94, 0.2)",
        marginTop: 10,
    },
    summaryTitle: {
        fontSize: 16,
        fontWeight: "700",
        color: "#22c55e",
        marginBottom: 16,
    },
    summaryRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.06)",
    },
    summaryLabel: {
        fontSize: 14,
        color: "#6b7280",
    },
    summaryValue: {
        fontSize: 14,
        color: "#FFFFFF",
        fontWeight: "500",
    },
    bottomBar: {
        flexDirection: "row",
        paddingHorizontal: 20,
        paddingTop: 16,
        gap: 12,
        borderTopWidth: 1,
        borderTopColor: "rgba(255, 255, 255, 0.06)",
    },
    secondaryButton: {
        flex: 1,
        paddingVertical: 16,
        borderRadius: 14,
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        alignItems: "center",
    },
    secondaryButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    primaryButton: {
        flex: 2,
        borderRadius: 14,
        overflow: "hidden",
    },
    primaryButtonGradient: {
        paddingVertical: 16,
        alignItems: "center",
    },
    primaryButtonText: {
        fontSize: 16,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    // Step 5 - Gallery/Media styles
    stepSubtitle: {
        fontSize: 14,
        color: "#6b7280",
        marginBottom: 20,
        lineHeight: 20,
    },
    inputHint: {
        fontSize: 12,
        color: "#6b7280",
        marginBottom: 12,
    },
    mediaGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
    },
    mediaThumb: {
        width: 100,
        height: 100,
        borderRadius: 12,
        overflow: "hidden",
        position: "relative",
    },
    mediaImage: {
        width: "100%",
        height: "100%",
    },
    removeButton: {
        position: "absolute",
        top: 6,
        right: 6,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "rgba(239, 68, 68, 0.9)",
        alignItems: "center",
        justifyContent: "center",
    },
    addMediaButton: {
        width: 100,
        height: 100,
        borderRadius: 12,
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.3)",
        borderStyle: "dashed",
        alignItems: "center",
        justifyContent: "center",
        gap: 6,
    },
    addMediaText: {
        fontSize: 11,
        color: "#6366f1",
        fontWeight: "500",
    },
    mediaSummary: {
        marginTop: 20,
        padding: 16,
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderRadius: 12,
        alignItems: "center",
    },
    mediaSummaryText: {
        fontSize: 14,
        color: "#a5b4fc",
    },
    // Step 6 - Advanced Settings Styles
    toggleRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        backgroundColor: "#1E1E1E",
        borderRadius: 12,
        padding: 16,
    },
    toggleInfo: {
        flexDirection: "row",
        alignItems: "center",
        flex: 1,
        gap: 12,
    },
    toggleTextContainer: {
        flex: 1,
    },
    toggleLabel: {
        fontSize: 15,
        color: "#FFFFFF",
        fontWeight: "600",
    },
    toggleHint: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 2,
    },
    nestedInput: {
        marginTop: 12,
        paddingLeft: 16,
        borderLeftWidth: 2,
        borderLeftColor: "rgba(99, 102, 241, 0.3)",
    },
    priceRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
    },
    priceInput: {
        flex: 1,
    },
    currencyBadge: {
        backgroundColor: "rgba(99, 102, 241, 0.2)",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 12,
    },
    currencyText: {
        fontSize: 14,
        color: "#6366f1",
        fontWeight: "600",
    },
    infoCard: {
        flexDirection: "row",
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderRadius: 12,
        padding: 16,
        gap: 12,
        marginVertical: 8,
    },
    infoContent: {
        flex: 1,
    },
    infoTitle: {
        fontSize: 14,
        color: "#FFFFFF",
        fontWeight: "600",
        marginBottom: 4,
    },
    infoText: {
        fontSize: 13,
        color: "#9ca3af",
        lineHeight: 20,
    },
    settingsSummary: {
        backgroundColor: "#1E1E1E",
        borderRadius: 12,
        padding: 16,
        marginTop: 16,
    },
    summaryItem: {
        flexDirection: "row",
        justifyContent: "space-between",
        paddingVertical: 8,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.05)",
    },
    // Date Picker Enhanced Styles
    eventTypeButton: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: 12,
        backgroundColor: "#1a1a2e",
        gap: 8,
        flex: 1,
    },
    eventTypeButtonActive: {
        backgroundColor: "#6366f1",
    },
    dateButtonActive: {
        backgroundColor: "#6366f1",
        borderColor: "#6366f1",
    },
    dateButtonTextActive: {
        color: "#FFFFFF",
    },
    timeButtonActive: {
        backgroundColor: "#a855f7",
        borderColor: "#a855f7",
    },
    pickerContainer: {
        backgroundColor: "#1a1a2e",
        borderRadius: 16,
        marginVertical: 8,
        overflow: "hidden",
        borderWidth: 1,
        borderColor: "rgba(99, 102, 241, 0.3)",
    },
    pickerHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderBottomWidth: 1,
        borderBottomColor: "rgba(255, 255, 255, 0.1)",
    },
    pickerTitle: {
        fontSize: 15,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    pickerDoneButton: {
        backgroundColor: "#6366f1",
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 8,
    },
    pickerDoneText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#FFFFFF",
    },
    inlinePicker: {
        height: 200,
        backgroundColor: "transparent",
    },
});

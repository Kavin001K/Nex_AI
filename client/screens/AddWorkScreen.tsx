import React, { useState, useCallback } from "react";
import {
    StyleSheet,
    View,
    Pressable,
    ScrollView,
    TextInput,
    ActivityIndicator,
    Alert,
    Image,
    Platform,
    KeyboardAvoidingView,
    Dimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import * as ImagePicker from "expo-image-picker";
import Animated, { FadeIn, FadeInDown, FadeInUp, ZoomIn, Layout } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    Camera,
    Image as ImageIcon,
    Link,
    X,
    Check,
    Upload,
    Briefcase,
    Tag,
    FileText,
    Globe,
    Plus,
    Trash2,
} from "lucide-react-native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";

import { ThemedText } from "@/components/ThemedText";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/hooks/useAuth";

const { width } = Dimensions.get("window");
const IMAGE_SIZE = (width - 60) / 3; // 3 images per row with gaps

interface AddWorkScreenProps {
    navigation: NativeStackNavigationProp<any>;
}

type ContentType = 'image' | 'link' | 'project';

interface ImageItem {
    id: string;
    uri: string;
    uploadProgress?: number;
    uploadedUrl?: string;
    error?: boolean;
}

const MAX_IMAGES = 6;

export default function AddWorkScreen({ navigation }: AddWorkScreenProps) {
    const insets = useSafeAreaInsets();
    const { user } = useAuth();

    const [contentType, setContentType] = useState<ContentType>('image');
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [images, setImages] = useState<ImageItem[]>([]);
    const [linkUrl, setLinkUrl] = useState("");
    const [linkTitle, setLinkTitle] = useState("");
    const [tags, setTags] = useState<string[]>([]);
    const [tagInput, setTagInput] = useState("");
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    const triggerHaptic = useCallback(async () => {
        if (Platform.OS === "web") return;
        try {
            await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        } catch { }
    }, []);

    const generateId = () => `img_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    const pickImages = async () => {
        if (images.length >= MAX_IMAGES) {
            Alert.alert("Limit Reached", `You can add up to ${MAX_IMAGES} images`);
            return;
        }

        triggerHaptic();

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            selectionLimit: MAX_IMAGES - images.length,
            quality: 0.8,
        });

        if (!result.canceled && result.assets) {
            const newImages: ImageItem[] = result.assets.map(asset => ({
                id: generateId(),
                uri: asset.uri,
            }));
            setImages(prev => [...prev, ...newImages].slice(0, MAX_IMAGES));
        }
    };

    const takePhoto = async () => {
        if (images.length >= MAX_IMAGES) {
            Alert.alert("Limit Reached", `You can add up to ${MAX_IMAGES} images`);
            return;
        }

        triggerHaptic();

        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert("Permission Denied", "Camera permission is required to take photos.");
            return;
        }

        const result = await ImagePicker.launchCameraAsync({
            quality: 0.8,
        });

        if (!result.canceled && result.assets[0]) {
            const newImage: ImageItem = {
                id: generateId(),
                uri: result.assets[0].uri,
            };
            setImages(prev => [...prev, newImage]);
        }
    };

    const removeImage = (id: string) => {
        triggerHaptic();
        setImages(prev => prev.filter(img => img.id !== id));
    };

    const addTag = () => {
        const trimmedTag = tagInput.trim().toLowerCase();
        if (trimmedTag && !tags.includes(trimmedTag) && tags.length < 5) {
            setTags([...tags, trimmedTag]);
            setTagInput("");
        }
    };

    const removeTag = (tagToRemove: string) => {
        setTags(tags.filter(t => t !== tagToRemove));
    };

    // Optimized parallel image upload
    const uploadImages = async (): Promise<string[]> => {
        const uploadedUrls: string[] = [];
        const totalImages = images.length;
        let completed = 0;

        // Upload all images in parallel with chunking for efficiency
        const uploadPromises = images.map(async (image, index) => {
            try {
                const fileName = `work_${user?.id}_${Date.now()}_${index}.jpg`;
                const filePath = `portfolio/${user?.id}/${fileName}`;

                // Fetch the image as blob
                const response = await fetch(image.uri);
                const blob = await response.blob();
                const arrayBuffer = await new Response(blob).arrayBuffer();

                const { error: uploadError } = await supabase.storage
                    .from('portfolio')
                    .upload(filePath, arrayBuffer, {
                        contentType: 'image/jpeg',
                        upsert: true,
                    });

                if (uploadError) {
                    console.log(`Upload error for image ${index}:`, uploadError);
                    return null;
                }

                // Get public URL
                const { data: urlData } = supabase.storage
                    .from('portfolio')
                    .getPublicUrl(filePath);

                completed++;
                setUploadProgress(Math.round((completed / totalImages) * 100));

                return urlData.publicUrl;
            } catch (error) {
                console.log(`Image ${index} upload error:`, error);
                return null;
            }
        });

        const results = await Promise.all(uploadPromises);

        // Filter out failed uploads
        results.forEach(url => {
            if (url) uploadedUrls.push(url);
        });

        return uploadedUrls;
    };

    const handleSubmit = async () => {
        if (!user) {
            Alert.alert("Error", "Please log in to add work");
            return;
        }

        if ((contentType === 'image' || contentType === 'project') && images.length === 0) {
            Alert.alert("Missing Images", "Please select at least one image to upload");
            return;
        }

        if (contentType === 'link' && !linkUrl) {
            Alert.alert("Missing Link", "Please enter a URL");
            return;
        }

        if (!title.trim()) {
            Alert.alert("Missing Title", "Please add a title for your work");
            return;
        }

        triggerHaptic();
        setIsUploading(true);
        setUploadProgress(0);

        try {
            let imageUrls: string[] = [];

            // Upload images if present
            if (images.length > 0) {
                imageUrls = await uploadImages();
                if (imageUrls.length === 0) {
                    throw new Error("Failed to upload images");
                }
            }

            // The primary image is the first one
            const primaryImageUrl = imageUrls[0] || null;

            // Additional images stored in array
            const additionalImages = imageUrls.slice(1);

            // Add to portfolio
            const { data, error } = await supabase.rpc('add_portfolio_item', {
                p_content_type: contentType,
                p_title: title.trim(),
                p_description: description.trim() || null,
                p_image_url: primaryImageUrl,
                p_link_url: contentType === 'link' ? linkUrl : null,
                p_link_title: contentType === 'link' ? linkTitle : null,
                p_tags: tags,
                p_additional_images: additionalImages.length > 0 ? additionalImages : null,
            });

            if (error) throw error;

            if (data?.success) {
                await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Alert.alert(
                    "Work Added! 🎉",
                    `${images.length > 1 ? `${images.length} images uploaded` : 'Your work has been added'} to your portfolio.`,
                    [
                        { text: "Add More", onPress: resetForm },
                        { text: "View Profile", onPress: () => navigation.navigate("UserProfile", { userId: user.id }) },
                        { text: "Done", onPress: () => navigation.goBack() },
                    ]
                );
            } else {
                throw new Error(data?.error || "Failed to add work");
            }
        } catch (error: any) {
            Alert.alert("Error", error.message || "Failed to add work. Please try again.");
        } finally {
            setIsUploading(false);
            setUploadProgress(0);
        }
    };

    const resetForm = () => {
        setTitle("");
        setDescription("");
        setImages([]);
        setLinkUrl("");
        setLinkTitle("");
        setTags([]);
    };

    const ContentTypeButton = ({ type, icon: Icon, label }: { type: ContentType; icon: any; label: string }) => (
        <Pressable
            onPress={() => {
                triggerHaptic();
                setContentType(type);
            }}
            style={[
                styles.typeButton,
                contentType === type && styles.typeButtonActive,
            ]}
        >
            <Icon size={20} color={contentType === type ? "#FFFFFF" : "#6b7280"} />
            <ThemedText style={[
                styles.typeButtonText,
                contentType === type && styles.typeButtonTextActive,
            ]}>
                {label}
            </ThemedText>
        </Pressable>
    );

    const renderImageGrid = () => (
        <View style={styles.imagesGrid}>
            {images.map((image, index) => (
                <Animated.View
                    key={image.id}
                    entering={ZoomIn.delay(index * 50)}
                    layout={Layout.springify()}
                    style={styles.imageWrapper}
                >
                    <Image source={{ uri: image.uri }} style={styles.gridImage} />
                    <Pressable
                        onPress={() => removeImage(image.id)}
                        style={styles.removeImageBtn}
                    >
                        <X size={14} color="#FFFFFF" />
                    </Pressable>
                    {index === 0 && (
                        <View style={styles.primaryBadge}>
                            <ThemedText style={styles.primaryBadgeText}>Cover</ThemedText>
                        </View>
                    )}
                </Animated.View>
            ))}

            {/* Add More Button */}
            {images.length < MAX_IMAGES && (
                <Pressable onPress={pickImages} style={styles.addMoreButton}>
                    <Plus size={28} color="#6366f1" />
                    <ThemedText style={styles.addMoreText}>
                        {images.length === 0 ? 'Add' : 'More'}
                    </ThemedText>
                </Pressable>
            )}
        </View>
    );

    return (
        <View style={styles.container}>
            <LinearGradient
                colors={["#0a0a1a", "#050510", "#020208"]}
                style={StyleSheet.absoluteFill}
            />

            {/* Header */}
            <Animated.View
                entering={FadeIn}
                style={[styles.header, { paddingTop: insets.top + 8 }]}
            >
                <Pressable onPress={() => navigation.goBack()} style={styles.headerButton}>
                    <X size={24} color="#FFFFFF" />
                </Pressable>
                <ThemedText style={styles.headerTitle}>Add Work</ThemedText>
                <Pressable
                    onPress={handleSubmit}
                    disabled={isUploading}
                    style={[styles.headerButton, styles.submitButton]}
                >
                    {isUploading ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                        <Check size={24} color="#FFFFFF" />
                    )}
                </Pressable>
            </Animated.View>

            <KeyboardAvoidingView
                style={{ flex: 1 }}
                behavior={Platform.OS === "ios" ? "padding" : undefined}
            >
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {/* Content Type Selector */}
                    <Animated.View entering={FadeInDown.delay(100)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Content Type</ThemedText>
                        <View style={styles.typeButtons}>
                            <ContentTypeButton type="image" icon={ImageIcon} label="Image" />
                            <ContentTypeButton type="link" icon={Link} label="Link" />
                            <ContentTypeButton type="project" icon={Briefcase} label="Project" />
                        </View>
                    </Animated.View>

                    {/* Multi-Image Upload Area */}
                    {(contentType === 'image' || contentType === 'project') && (
                        <Animated.View entering={FadeInDown.delay(150)} style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <ThemedText style={styles.sectionTitle}>
                                    {contentType === 'project' ? 'Project Images' : 'Images'}
                                </ThemedText>
                                <ThemedText style={styles.imageCount}>
                                    {images.length}/{MAX_IMAGES}
                                </ThemedText>
                            </View>

                            {images.length > 0 ? (
                                <>
                                    {renderImageGrid()}
                                    <ThemedText style={styles.helperText}>
                                        First image will be used as cover. Drag to reorder.
                                    </ThemedText>
                                </>
                            ) : (
                                <View style={styles.uploadButtons}>
                                    <Pressable onPress={pickImages} style={styles.uploadButton}>
                                        <LinearGradient
                                            colors={["rgba(99, 102, 241, 0.15)", "rgba(99, 102, 241, 0.05)"]}
                                            style={styles.uploadButtonGradient}
                                        >
                                            <Upload size={28} color="#6366f1" />
                                            <ThemedText style={styles.uploadButtonText}>
                                                Choose from Gallery
                                            </ThemedText>
                                            <ThemedText style={styles.uploadButtonHint}>
                                                Select up to {MAX_IMAGES} images
                                            </ThemedText>
                                        </LinearGradient>
                                    </Pressable>

                                    <Pressable onPress={takePhoto} style={styles.uploadButtonSmall}>
                                        <Camera size={20} color="#22c55e" />
                                        <ThemedText style={styles.uploadButtonSmallText}>
                                            Take Photo
                                        </ThemedText>
                                    </Pressable>
                                </View>
                            )}
                        </Animated.View>
                    )}

                    {/* Link Input */}
                    {contentType === 'link' && (
                        <Animated.View entering={FadeInDown.delay(150)} style={styles.section}>
                            <ThemedText style={styles.sectionTitle}>Link URL</ThemedText>
                            <View style={styles.inputContainer}>
                                <Globe size={20} color="#6b7280" />
                                <TextInput
                                    style={styles.input}
                                    placeholder="https://example.com"
                                    placeholderTextColor="#6b7280"
                                    value={linkUrl}
                                    onChangeText={setLinkUrl}
                                    autoCapitalize="none"
                                    keyboardType="url"
                                />
                            </View>

                            <ThemedText style={[styles.sectionTitle, { marginTop: 16 }]}>Link Title (Optional)</ThemedText>
                            <View style={styles.inputContainer}>
                                <Link size={20} color="#6b7280" />
                                <TextInput
                                    style={styles.input}
                                    placeholder="My Awesome Project"
                                    placeholderTextColor="#6b7280"
                                    value={linkTitle}
                                    onChangeText={setLinkTitle}
                                />
                            </View>
                        </Animated.View>
                    )}

                    {/* Title */}
                    <Animated.View entering={FadeInDown.delay(200)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Title *</ThemedText>
                        <View style={styles.inputContainer}>
                            <FileText size={20} color="#6b7280" />
                            <TextInput
                                style={styles.input}
                                placeholder="Give your work a title"
                                placeholderTextColor="#6b7280"
                                value={title}
                                onChangeText={setTitle}
                                maxLength={100}
                            />
                        </View>
                    </Animated.View>

                    {/* Description */}
                    <Animated.View entering={FadeInDown.delay(250)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Description</ThemedText>
                        <View style={[styles.inputContainer, styles.textAreaContainer]}>
                            <TextInput
                                style={[styles.input, styles.textArea]}
                                placeholder="Tell people about this work..."
                                placeholderTextColor="#6b7280"
                                value={description}
                                onChangeText={setDescription}
                                multiline
                                numberOfLines={4}
                                maxLength={500}
                            />
                        </View>
                        <ThemedText style={styles.charCount}>{description.length}/500</ThemedText>
                    </Animated.View>

                    {/* Tags */}
                    <Animated.View entering={FadeInDown.delay(300)} style={styles.section}>
                        <ThemedText style={styles.sectionTitle}>Tags (up to 5)</ThemedText>
                        <View style={styles.inputContainer}>
                            <Tag size={20} color="#6b7280" />
                            <TextInput
                                style={styles.input}
                                placeholder="Add a tag and press enter"
                                placeholderTextColor="#6b7280"
                                value={tagInput}
                                onChangeText={setTagInput}
                                onSubmitEditing={addTag}
                                returnKeyType="done"
                            />
                        </View>

                        {tags.length > 0 && (
                            <View style={styles.tagsList}>
                                {tags.map((tag) => (
                                    <Animated.View key={tag} entering={ZoomIn} style={styles.tag}>
                                        <ThemedText style={styles.tagText}>#{tag}</ThemedText>
                                        <Pressable onPress={() => removeTag(tag)}>
                                            <X size={14} color="#9ca3af" />
                                        </Pressable>
                                    </Animated.View>
                                ))}
                            </View>
                        )}
                    </Animated.View>

                    {/* Submit Button */}
                    <Animated.View entering={FadeInUp.delay(350)} style={styles.submitSection}>
                        <Pressable
                            onPress={handleSubmit}
                            disabled={isUploading}
                            style={styles.submitButtonLarge}
                        >
                            <LinearGradient
                                colors={isUploading ? ["#4b5563", "#374151"] : ["#6366f1", "#a855f7"]}
                                style={styles.submitButtonGradient}
                            >
                                {isUploading ? (
                                    <>
                                        <ActivityIndicator size="small" color="#FFFFFF" />
                                        <ThemedText style={styles.submitButtonText}>
                                            Uploading... {uploadProgress}%
                                        </ThemedText>
                                    </>
                                ) : (
                                    <>
                                        <Upload size={20} color="#FFFFFF" />
                                        <ThemedText style={styles.submitButtonText}>
                                            {images.length > 1
                                                ? `Add ${images.length} Images to Portfolio`
                                                : 'Add to Portfolio'
                                            }
                                        </ThemedText>
                                    </>
                                )}
                            </LinearGradient>
                        </Pressable>
                    </Animated.View>
                </ScrollView>
            </KeyboardAvoidingView>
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
    headerButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: "rgba(255, 255, 255, 0.08)",
        alignItems: "center",
        justifyContent: "center",
    },
    submitButton: {
        backgroundColor: "#6366f1",
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingHorizontal: 20,
        paddingBottom: 40,
    },

    // Section
    section: {
        marginBottom: 24,
    },
    sectionHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 10,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: "600",
        color: "#9ca3af",
        textTransform: "uppercase",
        letterSpacing: 0.5,
    },
    imageCount: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6366f1",
    },

    // Type Buttons
    typeButtons: {
        flexDirection: "row",
        gap: 10,
    },
    typeButton: {
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        paddingVertical: 14,
        borderRadius: 14,
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    typeButtonActive: {
        backgroundColor: "#6366f1",
        borderColor: "#6366f1",
    },
    typeButtonText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#6b7280",
    },
    typeButtonTextActive: {
        color: "#FFFFFF",
    },

    // Multi-Image Grid
    imagesGrid: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 10,
    },
    imageWrapper: {
        width: IMAGE_SIZE,
        height: IMAGE_SIZE,
        borderRadius: 12,
        overflow: "hidden",
        position: "relative",
    },
    gridImage: {
        width: "100%",
        height: "100%",
        borderRadius: 12,
    },
    removeImageBtn: {
        position: "absolute",
        top: 6,
        right: 6,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: "rgba(0, 0, 0, 0.7)",
        alignItems: "center",
        justifyContent: "center",
    },
    primaryBadge: {
        position: "absolute",
        bottom: 6,
        left: 6,
        backgroundColor: "#6366f1",
        paddingHorizontal: 8,
        paddingVertical: 3,
        borderRadius: 6,
    },
    primaryBadgeText: {
        fontSize: 10,
        fontWeight: "700",
        color: "#FFFFFF",
    },
    addMoreButton: {
        width: IMAGE_SIZE,
        height: IMAGE_SIZE,
        borderRadius: 12,
        backgroundColor: "rgba(99, 102, 241, 0.1)",
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.3)",
        borderStyle: "dashed",
        alignItems: "center",
        justifyContent: "center",
    },
    addMoreText: {
        fontSize: 12,
        fontWeight: "600",
        color: "#6366f1",
        marginTop: 4,
    },
    helperText: {
        fontSize: 12,
        color: "#6b7280",
        marginTop: 10,
        textAlign: "center",
    },

    // Image Upload
    uploadButtons: {
        gap: 12,
    },
    uploadButton: {
        borderRadius: 16,
        overflow: "hidden",
    },
    uploadButtonGradient: {
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 40,
        borderRadius: 16,
        borderWidth: 2,
        borderColor: "rgba(99, 102, 241, 0.3)",
        borderStyle: "dashed",
    },
    uploadButtonText: {
        fontSize: 16,
        fontWeight: "600",
        color: "#6366f1",
    },
    uploadButtonHint: {
        fontSize: 12,
        color: "#6b7280",
    },
    uploadButtonSmall: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 14,
        borderRadius: 12,
        backgroundColor: "rgba(34, 197, 94, 0.1)",
        borderWidth: 1,
        borderColor: "rgba(34, 197, 94, 0.3)",
    },
    uploadButtonSmallText: {
        fontSize: 14,
        fontWeight: "600",
        color: "#22c55e",
    },

    // Input
    inputContainer: {
        flexDirection: "row",
        alignItems: "center",
        backgroundColor: "rgba(255, 255, 255, 0.05)",
        borderRadius: 12,
        paddingHorizontal: 16,
        gap: 12,
        borderWidth: 1,
        borderColor: "rgba(255, 255, 255, 0.1)",
    },
    textAreaContainer: {
        alignItems: "flex-start",
        paddingVertical: 12,
    },
    input: {
        flex: 1,
        height: 50,
        color: "#FFFFFF",
        fontSize: 15,
    },
    textArea: {
        height: 100,
        textAlignVertical: "top",
    },
    charCount: {
        fontSize: 12,
        color: "#6b7280",
        textAlign: "right",
        marginTop: 6,
    },

    // Tags
    tagsList: {
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 8,
        marginTop: 12,
    },
    tag: {
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: "rgba(99, 102, 241, 0.15)",
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
    },
    tagText: {
        fontSize: 13,
        color: "#a5b4fc",
    },

    // Submit
    submitSection: {
        marginTop: 8,
    },
    submitButtonLarge: {
        borderRadius: 16,
        overflow: "hidden",
    },
    submitButtonGradient: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        paddingVertical: 18,
    },
    submitButtonText: {
        fontSize: 17,
        fontWeight: "700",
        color: "#FFFFFF",
    },
});

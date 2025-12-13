import { supabase } from "./supabase";

// Sample demo profiles for testing
const SAMPLE_PROFILES = [
    {
        id: "11111111-1111-1111-1111-111111111111",
        full_name: "Alex Johnson",
        headline: "Product Designer at Google",
        job_title: "Product Designer",
        company_name: "Google",
        city: "San Francisco",
        country: "USA",
        professional_category: "employee",
        avatar_url: "https://randomuser.me/api/portraits/men/32.jpg",
        connection_count: 234,
    },
    {
        id: "22222222-2222-2222-2222-222222222222",
        full_name: "Sarah Chen",
        headline: "Founder & CEO at TechFlow",
        job_title: "CEO",
        company_name: "TechFlow",
        city: "New York",
        country: "USA",
        professional_category: "founder",
        avatar_url: "https://randomuser.me/api/portraits/women/44.jpg",
        connection_count: 567,
    },
    {
        id: "33333333-3333-3333-3333-333333333333",
        full_name: "Raj Patel",
        headline: "Senior Software Engineer",
        job_title: "Senior Engineer",
        company_name: "Microsoft",
        city: "Seattle",
        country: "USA",
        professional_category: "employee",
        avatar_url: "https://randomuser.me/api/portraits/men/67.jpg",
        connection_count: 189,
    },
    {
        id: "44444444-4444-4444-4444-444444444444",
        full_name: "Emma Wilson",
        headline: "Venture Partner at Sequoia",
        job_title: "Venture Partner",
        company_name: "Sequoia Capital",
        city: "San Francisco",
        country: "USA",
        professional_category: "investor",
        avatar_url: "https://randomuser.me/api/portraits/women/28.jpg",
        connection_count: 892,
    },
    {
        id: "55555555-5555-5555-5555-555555555555",
        full_name: "Michael Brown",
        headline: "Freelance UX Consultant",
        job_title: "UX Consultant",
        company_name: "Independent",
        city: "Austin",
        country: "USA",
        professional_category: "freelancer",
        avatar_url: "https://randomuser.me/api/portraits/men/22.jpg",
        connection_count: 156,
    },
];

/**
 * Adds sample demo connections for testing purposes
 * @param userId - The current user's ID
 * @returns Promise with success status
 */
export async function addSampleConnections(userId: string): Promise<{
    success: boolean;
    count: number;
    error?: string;
}> {
    try {
        let addedCount = 0;

        for (const profile of SAMPLE_PROFILES) {
            // First, upsert the demo profile
            await supabase.from("profiles").upsert(
                {
                    ...profile,
                    is_public: true,
                    is_profile_complete: true,
                    email: `${profile.full_name.toLowerCase().replace(" ", ".")}@demo.nex`,
                },
                { onConflict: "id" }
            );

            // Check if connection already exists
            const { data: existing } = await supabase
                .from("connections")
                .select("id")
                .eq("user_id", userId)
                .eq("connected_user_id", profile.id)
                .single();

            if (!existing) {
                // Add the connection
                const strength = Math.floor(40 + Math.random() * 50);
                const { error } = await supabase.from("connections").insert({
                    user_id: userId,
                    connected_user_id: profile.id,
                    relationship_strength: strength,
                    connected_via: "qr_scan",
                    is_favorite: Math.random() > 0.7,
                });

                if (!error) {
                    addedCount++;
                }
            }
        }

        // Update connection count for the user
        await supabase
            .from("profiles")
            .update({
                connection_count: SAMPLE_PROFILES.length,
            })
            .eq("id", userId);

        return { success: true, count: addedCount };
    } catch (error: any) {
        console.error("Error adding sample connections:", error);
        return { success: false, count: 0, error: error.message };
    }
}

/**
 * Removes all sample demo connections
 * @param userId - The current user's ID
 */
export async function removeSampleConnections(userId: string): Promise<void> {
    const sampleIds = SAMPLE_PROFILES.map((p) => p.id);

    await supabase
        .from("connections")
        .delete()
        .eq("user_id", userId)
        .in("connected_user_id", sampleIds);

    // Update connection count
    const { count } = await supabase
        .from("connections")
        .select("*", { count: "exact", head: true })
        .eq("user_id", userId);

    await supabase
        .from("profiles")
        .update({ connection_count: count || 0 })
        .eq("id", userId);
}

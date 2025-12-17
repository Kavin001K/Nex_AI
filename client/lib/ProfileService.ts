/**
 * Profile Service
 * Centralized service for all profile-related database operations.
 * This provides a layer of abstraction between UI components and Supabase,
 * making it easier to change the data provider or add logging/caching.
 */

import { supabase, Profile } from './supabase';

export interface ProfileCheckResult {
    exists: boolean;
    isComplete: boolean;
    hasName: boolean;
    hasJobTitle: boolean;
    profile: Partial<Profile> | null;
}

export interface ProfileUpdateData {
    full_name?: string;
    job_title?: string;
    company?: string;
    bio?: string;
    avatar_url?: string;
    linkedin_url?: string;
    twitter_handle?: string;
    website_url?: string;
    phone?: string;
    is_profile_complete?: boolean;
}

class ProfileService {
    /**
     * Get a user's profile by ID
     */
    async getProfile(userId: string): Promise<Profile | null> {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .maybeSingle();

            if (error) {
                console.error('ProfileService.getProfile error:', error);
                return null;
            }

            return data;
        } catch (error) {
            console.error('ProfileService.getProfile exception:', error);
            return null;
        }
    }

    /**
     * Check if a user's profile exists and is complete
     */
    async checkProfileStatus(userId: string): Promise<ProfileCheckResult> {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('is_profile_complete, full_name, job_title')
                .eq('id', userId)
                .maybeSingle();

            if (error) {
                console.error('ProfileService.checkProfileStatus error:', error);
                return {
                    exists: false,
                    isComplete: false,
                    hasName: false,
                    hasJobTitle: false,
                    profile: null,
                };
            }

            const exists = !!data;
            const hasName = !!(data?.full_name && data.full_name.trim().length > 0);
            const hasJobTitle = !!(data?.job_title && data.job_title.trim().length > 0);
            const isComplete = data?.is_profile_complete === true;

            return {
                exists,
                isComplete,
                hasName,
                hasJobTitle,
                profile: data as Partial<Profile> | null,
            };
        } catch (error) {
            console.error('ProfileService.checkProfileStatus exception:', error);
            return {
                exists: false,
                isComplete: false,
                hasName: false,
                hasJobTitle: false,
                profile: null,
            };
        }
    }

    /**
     * Update a user's profile
     */
    async updateProfile(userId: string, updates: ProfileUpdateData): Promise<{ success: boolean; error?: string }> {
        try {
            const { error } = await supabase
                .from('profiles')
                .update(updates)
                .eq('id', userId);

            if (error) {
                console.error('ProfileService.updateProfile error:', error);
                return { success: false, error: error.message };
            }

            return { success: true };
        } catch (error) {
            console.error('ProfileService.updateProfile exception:', error);
            return { success: false, error: 'An unexpected error occurred' };
        }
    }

    /**
     * Create a new profile for a user
     */
    async createProfile(userId: string, profileData: ProfileUpdateData): Promise<{ success: boolean; error?: string }> {
        try {
            const { error } = await supabase
                .from('profiles')
                .insert({
                    id: userId,
                    ...profileData,
                });

            if (error) {
                console.error('ProfileService.createProfile error:', error);
                return { success: false, error: error.message };
            }

            return { success: true };
        } catch (error) {
            console.error('ProfileService.createProfile exception:', error);
            return { success: false, error: 'An unexpected error occurred' };
        }
    }

    /**
     * Get a profile by NEX-ID
     */
    async getProfileByNexId(nexId: string): Promise<Profile | null> {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .eq('nex_id', nexId)
                .maybeSingle();

            if (error) {
                console.error('ProfileService.getProfileByNexId error:', error);
                return null;
            }

            return data;
        } catch (error) {
            console.error('ProfileService.getProfileByNexId exception:', error);
            return null;
        }
    }

    /**
     * Search profiles by name or job title
     */
    async searchProfiles(query: string, limit: number = 20): Promise<Profile[]> {
        try {
            const { data, error } = await supabase
                .from('profiles')
                .select('*')
                .or(`full_name.ilike.%${query}%,job_title.ilike.%${query}%,nex_id.ilike.%${query}%`)
                .limit(limit);

            if (error) {
                console.error('ProfileService.searchProfiles error:', error);
                return [];
            }

            return data || [];
        } catch (error) {
            console.error('ProfileService.searchProfiles exception:', error);
            return [];
        }
    }
}

// Export singleton instance
export const profileService = new ProfileService();
export default profileService;
